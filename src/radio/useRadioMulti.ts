import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Airport } from '../config/airports';
import type { KV } from '../schedule/quota';
import { createJsonPref } from '../settings/jsonPref';
import type { ModeStore } from './modeStore';
import type { RadioState } from './radioMachine';
import type { RadioPlayer } from './RadioPlayer';
import { useRadio } from './useRadio';

export type ChannelRadio = { id: string; state: RadioState; volume: number };

const VOLUME_KEY = (id: string) => `radio.volume.${id}`;
/** Tárolt hangerő → 0..1; a nem szám az alapérték (1). */
const parseVolume = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1);

/**
 * Több rádiócsatorna egyszerre: csatornánként saját lejátszó és saját csatlakozási logika (`useRadio`),
 * saját, mentett hangerő. A zárképernyő és az értesítés az elsőként megszólaló csatornáé, közös felirattal;
 * ha az leáll, átkerül a következőre. Ha a zárképernyőről megállítják, mind megáll (és folytatható).
 * A csatornák száma egy reptérnél állandó, ezért a `useRadio`-hívások sorrendje nem változik.
 */
export function useRadioMulti(opts: { airport: Airport; store: ModeStore; kv: KV; makePlayer: () => RadioPlayer }) {
  const { airport, store, kv } = opts;
  const channels = airport.channels;
  // Csatornánként egy lejátszó és egy „egycsatornás reptér”; a zárképernyőt alapból egyik sem veszi át.
  const players = useMemo(
    () =>
      channels.map(() => {
        const p = opts.makePlayer();
        p.setLockScreen(false);
        return p;
      }),
    [airport], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const subAirports = useMemo(() => channels.map((c) => ({ ...airport, channels: [c] })), [airport]); // eslint-disable-line react-hooks/exhaustive-deps
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const radios = channels.map((_, i) => useRadio({ player: players[i], store, airport: subAirports[i] }));

  // Hangerő csatornánként, mentve.
  const [volumes, setVolumes] = useState<Record<string, number>>({});
  // Amit a felhasználó már állított, azt a későn betöltődő mentett érték nem írja felül.
  const touched = useRef(new Set<string>());
  const radiosRef = useRef(radios);
  radiosRef.current = radios;
  useEffect(() => {
    let alive = true;
    channels.forEach((c, i) => {
      void createJsonPref(kv, VOLUME_KEY(c.id), parseVolume, 1)
        .load()
        .then((v) => {
          if (!alive || touched.current.has(c.id)) return;
          setVolumes((m) => ({ ...m, [c.id]: v }));
          radiosRef.current[i].setVolume(v);
        });
    });
    return () => {
      alive = false;
    };
  }, [airport, kv]); // eslint-disable-line react-hooks/exhaustive-deps

  const setVolume = useCallback(
    (id: string, v: number) => {
      const i = channels.findIndex((c) => c.id === id);
      if (i < 0) return;
      const clamped = parseVolume(v);
      touched.current.add(id);
      setVolumes((m) => ({ ...m, [id]: clamped }));
      radiosRef.current[i].setVolume(clamped);
      void createJsonPref(kv, VOLUME_KEY(id), parseVolume, 1).save(clamped);
    },
    [airport, kv], // eslint-disable-line react-hooks/exhaustive-deps
  );

  // Melyik csatorna szól (nem idle), megszólalási sorrendben: a zárképernyő az elsőé.
  const activeIds = channels.filter((_, i) => radios[i].state.kind !== 'idle').map((c) => c.id);
  const order = useRef<string[]>([]);
  order.current = [...order.current.filter((id) => activeIds.includes(id)), ...activeIds.filter((id) => !order.current.includes(id))];
  // A zárképernyő gazdája: ha szól vagy szünetel, megtartja; különben az első szóló csatorna;
  // ha egy sem szól, az első bekapcsolt. Így nem kerül egy épp csatlakozó (néma) lejátszóra.
  const kindOf = (id: string) => radios[channels.findIndex((c) => c.id === id)]?.state.kind;
  const owner = useRef<string | null>(null);
  const prev = owner.current;
  owner.current =
    prev && (kindOf(prev) === 'live' || kindOf(prev) === 'paused')
      ? prev
      : (order.current.find((id) => kindOf(id) === 'live') ?? order.current[0] ?? null);
  const lockOwner = owner.current;
  const ordered = order.current.join(',');

  useEffect(() => {
    // A felirat a gazdával kezdődik, utána a többi a megszólalás sorrendjében.
    const ids = lockOwner ? [lockOwner, ...order.current.filter((id) => id !== lockOwner)] : order.current;
    const names = ids.map((id) => channels.find((c) => c.id === id)!);
    const meta =
      names.length <= 1
        ? { title: `${airport.icao} ${names[0]?.name ?? ''}`.trim(), artist: names[0]?.freq ?? '' }
        : { title: `${airport.icao} ${names.map((c) => c.name).join(' + ')}`, artist: '' };
    channels.forEach((c, i) => {
      if (c.id === lockOwner) players[i].setLockScreen(true, meta);
      else players[i].setLockScreen(false);
    });
  }, [lockOwner, ordered]); // eslint-disable-line react-hooks/exhaustive-deps

  // A zárképernyőről (vagy hívás miatt) megállítva: a többi csatorna leáll (a csatlakozók időzítőivel együtt),
  // és megjegyezzük őket; folytatáskor (a buborékból vagy a zárképernyőről) újraindulnak.
  const ownerIdx = channels.findIndex((c) => c.id === lockOwner);
  const ownerPaused = ownerIdx >= 0 && radios[ownerIdx].state.kind === 'paused';
  const heldByLock = useRef<string[]>([]);
  const restartHeld = () => {
    const ids = heldByLock.current;
    heldByLock.current = [];
    ids.forEach((id) => {
      const r = radiosRef.current[channels.findIndex((c) => c.id === id)];
      if (r && r.state.kind === 'idle') r.play(id);
    });
  };
  useEffect(() => {
    if (ownerPaused) {
      channels.forEach((c, i) => {
        const r = radiosRef.current[i];
        if (i === ownerIdx || r.state.kind === 'idle') return;
        heldByLock.current.push(c.id);
        r.stop();
      });
    } else if (ownerIdx >= 0 && radiosRef.current[ownerIdx].state.kind === 'live') {
      restartHeld(); // a zárképernyőről folytatták
    }
  }, [ownerPaused]); // eslint-disable-line react-hooks/exhaustive-deps

  const resume = useCallback(() => {
    radiosRef.current.forEach((r) => r.state.kind === 'paused' && r.resume());
    restartHeld();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = useCallback(
    (id: string) => {
      const i = channels.findIndex((c) => c.id === id);
      if (i < 0) return;
      const r = radiosRef.current[i];
      if (r.state.kind === 'idle') {
        // Zárképernyős szünet közben bekapcsolt csatorna: a szünet véget ér, a többi is folytatódik.
        if (radiosRef.current.some((x) => x.state.kind === 'paused')) resume();
        heldByLock.current = heldByLock.current.filter((x) => x !== id);
        r.play(id);
      } else {
        heldByLock.current = heldByLock.current.filter((x) => x !== id);
        r.stop();
      }
    },
    [airport, resume], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const stopAll = useCallback(() => {
    heldByLock.current = [];
    radiosRef.current.forEach((r) => r.stop());
  }, []);

  const list: ChannelRadio[] = channels.map((c, i) => ({ id: c.id, state: radios[i].state, volume: volumes[c.id] ?? 1 }));
  return { channels: list, toggle, stopAll, resume, setVolume, liveCount: activeIds.length, lockOwner };
}
