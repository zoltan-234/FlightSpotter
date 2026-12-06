import { useCallback, useEffect, useRef, useState } from 'react';
import type { Airport, Channel } from '../config/airports';
import type { ModeStore } from './modeStore';
import { INITIAL, step, type Effect, type RadioEvent, type RadioState } from './radioMachine';
import type { RadioPlayer } from './RadioPlayer';
import { RADIO_HEADERS } from './streamModes';

/** Ha egy mód ennyi idő alatt nem szólal meg, sikertelennek számít. */
const START_TIMEOUT_MS = 15_000;
/** Szólás közben ennyi ideig tartó elnémulás megszakadásnak számít. */
const STALL_MS = 8_000;
/** Ha a lejátszás ennyi másodperccel lemaradt az élő adástól, újratölt. */
const MAX_BEHIND_S = 10;
const VOLUME_CURVE = 1.6;
/** Betöltés után ennyi ideig a „nem szól, nem pufferel” még nem jelent megállítást. */
const LOAD_GRACE_MS = 3_000;
/** Az élő adásra visszaugrás legfeljebb ilyen gyakran. */
const CATCH_UP_EVERY_MS = 60_000;

export function useRadio(opts: { player: RadioPlayer; store: ModeStore; airport: Airport }) {
  const { player, store, airport } = opts;
  const [state, setState] = useState<RadioState>(INITIAL);
  const [volume, setVolumeState] = useState(1);
  const stateRef = useRef<RadioState>(INITIAL);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const watchdog = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stall = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastUri = useRef<string | null>(null);
  const loadedAt = useRef(0);
  const lastCatchUp = useRef(-Infinity);

  const channelOf = useCallback((id: string) => airport.channels.find((c) => c.id === id), [airport]);
  const meta = (c?: Channel) => ({ title: `${airport.icao} ${c?.name ?? ''}`.trim(), artist: c?.freq ?? '' });

  const clearTimer = (t: { current: ReturnType<typeof setTimeout> | null }) => {
    if (t.current) clearTimeout(t.current);
    t.current = null;
  };

  const dispatchRef = useRef<(e: RadioEvent) => void>(() => {});
  dispatchRef.current = (e: RadioEvent) => {
    const r = step(stateRef.current, e, { mount: (id) => channelOf(id)?.mount ?? id });
    if (r.state === stateRef.current && r.effects.length === 0) return;
    stateRef.current = r.state;
    setState(r.state);
    r.effects.forEach(run);
  };
  const dispatch = (e: RadioEvent) => dispatchRef.current(e);

  function run(fx: Effect) {
    switch (fx.type) {
      case 'unload':
        clearTimer(watchdog);
        clearTimer(stall);
        lastUri.current = null;
        player.unload();
        break;
      case 'load': {
        const s = stateRef.current;
        const ch = 'channelId' in s ? channelOf(s.channelId) : undefined;
        lastUri.current = fx.uri;
        loadedAt.current = Date.now();
        player.load(fx.uri, RADIO_HEADERS, meta(ch));
        clearTimer(watchdog);
        watchdog.current = setTimeout(() => dispatch({ type: 'failed', gen: fx.gen }), START_TIMEOUT_MS);
        break;
      }
      case 'schedule': {
        const t = setTimeout(() => {
          timers.current.delete(t);
          dispatch({ type: 'timer', gen: fx.gen });
        }, fx.ms);
        timers.current.add(t);
        break;
      }
      case 'saveMode':
        void store.set(fx.channelId, fx.mode);
        break;
    }
  }

  // A lejátszó állapotából események. Az expo-audio pufferelés közben is „playing”-et jelez,
  // ezért a valódi hang = playing && !buffering.
  useEffect(() => {
    return player.onStatus((ps) => {
      const s = stateRef.current;
      const sounding = ps.playing && !ps.buffering;
      const broken = !!ps.error || ps.ended;

      if (s.kind === 'connecting') {
        if (sounding) {
          clearTimer(watchdog);
          dispatch({ type: 'started', gen: s.gen });
        } else if (broken) {
          clearTimer(watchdog);
          dispatch({ type: 'failed', gen: s.gen });
        }
        return;
      }

      if (s.kind === 'paused') {
        if (broken) dispatch({ type: 'lost', gen: s.gen });
        else if (sounding) dispatch({ type: 'resumed', gen: s.gen });
        return;
      }

      if (s.kind !== 'live') return;
      if (broken) {
        clearTimer(stall);
        dispatch({ type: 'lost', gen: s.gen });
        return;
      }
      if (ps.buffering) {
        if (!stall.current) {
          stall.current = setTimeout(() => {
            stall.current = null;
            dispatch({ type: 'lost', gen: s.gen });
          }, STALL_MS);
        }
        return;
      }
      clearTimer(stall);
      if (sounding) {
        const behind = ps.offsetFromLiveS !== null && ps.offsetFromLiveS > MAX_BEHIND_S;
        if (behind && lastUri.current && Date.now() - lastCatchUp.current > CATCH_UP_EVERY_MS) {
          lastCatchUp.current = Date.now();
          loadedAt.current = Date.now();
          player.load(lastUri.current, RADIO_HEADERS, meta(channelOf(s.channelId)));
        }
      } else if (Date.now() - loadedAt.current > LOAD_GRACE_MS) {
        // Nem szól, nem pufferel, nincs hiba: kívülről állították meg (zárképernyő, értesítés, hívás).
        dispatch({ type: 'paused', gen: s.gen });
      }
    });
  }, [player, channelOf]); // eslint-disable-line react-hooks/exhaustive-deps

  // Leszereléskor minden időzítő és a hang leáll.
  useEffect(() => {
    const t = timers.current;
    return () => {
      t.forEach(clearTimeout);
      clearTimer(watchdog);
      clearTimer(stall);
      player.unload();
      player.deactivate();
    };
  }, [player]);

  const play = useCallback(
    (channelId: string) => {
      void store.get(channelId).then((savedMode) => dispatch({ type: 'play', channelId, savedMode }));
    },
    [store], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const stop = useCallback(() => {
    dispatch({ type: 'stop' });
    player.deactivate();
  }, [player]); // eslint-disable-line react-hooks/exhaustive-deps
  const resume = useCallback(() => {
    if (stateRef.current.kind === 'paused') player.resume();
  }, [player]);
  const setVolume = useCallback(
    (v: number) => {
      const clamped = Math.min(1, Math.max(0, v));
      setVolumeState(clamped);
      player.setVolume(clamped ** VOLUME_CURVE);
    },
    [player],
  );

  const channel = 'channelId' in state ? channelOf(state.channelId) : undefined;
  return { state, channel, play, stop, resume, volume, setVolume };
}
