import { modeOrder, STREAM_MODES, type StreamModeId } from './streamModes';

/** Sikertelen mód után ennyi múlva jön a következő (TECHNIKAI_LEIRAS 2.2). */
export const NEXT_MODE_MS = 1_000;
/** Ha minden mód elbukott, ennyi szünet után újra az elejéről. */
export const ROUND_PAUSE_MS = 5_000;
/** Szólás közbeni megszakadás után ennyi múlva csatlakozik újra. */
export const RECONNECT_MS = 3_000;

export type RadioState =
  | { kind: 'idle'; gen: number }
  | { kind: 'connecting'; gen: number; channelId: string; order: StreamModeId[]; modeIdx: number; round: number }
  /** Egy mód elbukott, 1 s múlva jön a következő. */
  | { kind: 'switching'; gen: number; channelId: string; order: StreamModeId[]; nextIdx: number; round: number }
  | { kind: 'live'; gen: number; channelId: string; mode: StreamModeId }
  /** Kívülről (zárképernyő, értesítés, hívás) megállítva; a lejátszó megmarad, folytatható. */
  | { kind: 'paused'; gen: number; channelId: string; mode: StreamModeId }
  | { kind: 'dropped'; gen: number; channelId: string; mode: StreamModeId }
  | { kind: 'waiting'; gen: number; channelId: string; order: StreamModeId[]; round: number };

export type RadioEvent =
  | { type: 'play'; channelId: string; savedMode?: StreamModeId }
  | { type: 'stop' }
  | { type: 'started'; gen: number }
  | { type: 'failed'; gen: number }
  | { type: 'lost'; gen: number }
  | { type: 'timer'; gen: number }
  | { type: 'paused'; gen: number }
  | { type: 'resumed'; gen: number };

export type Effect =
  | { type: 'load'; gen: number; uri: string }
  | { type: 'unload' }
  | { type: 'schedule'; gen: number; ms: number }
  | { type: 'saveMode'; channelId: string; mode: StreamModeId };

export const INITIAL: RadioState = { kind: 'idle', gen: 0 };

type Ctx = { mount(channelId: string): string };

function uriOf(id: StreamModeId, channelId: string, ctx: Ctx): string {
  const mode = STREAM_MODES.find((m) => m.id === id) ?? STREAM_MODES[0];
  return mode.uri(ctx.mount(channelId));
}

/**
 * A rádió csatlakozási állapotgépe (tiszta függvény). Minden csatornaváltás és leállítás
 * új generációt kezd; a régi generáció eseményei hatástalanok (TECHNIKAI_LEIRAS 2.4).
 */
export function step(s: RadioState, e: RadioEvent, ctx: Ctx): { state: RadioState; effects: Effect[] } {
  const same = { state: s, effects: [] as Effect[] };

  if (e.type === 'play') {
    const gen = s.gen + 1;
    const order = modeOrder(e.savedMode);
    return {
      state: { kind: 'connecting', gen, channelId: e.channelId, order, modeIdx: 0, round: 0 },
      effects: [{ type: 'unload' }, { type: 'load', gen, uri: uriOf(order[0], e.channelId, ctx) }],
    };
  }
  if (e.type === 'stop') {
    return { state: { kind: 'idle', gen: s.gen + 1 }, effects: [{ type: 'unload' }] };
  }
  if (e.gen !== s.gen) return same;

  switch (s.kind) {
    case 'connecting':
      if (e.type === 'started') {
        const mode = s.order[s.modeIdx];
        return {
          state: { kind: 'live', gen: s.gen, channelId: s.channelId, mode },
          effects: [{ type: 'saveMode', channelId: s.channelId, mode }],
        };
      }
      if (e.type === 'failed' || e.type === 'lost') {
        const last = s.modeIdx >= s.order.length - 1;
        if (last) {
          return {
            state: { kind: 'waiting', gen: s.gen, channelId: s.channelId, order: s.order, round: s.round },
            effects: [{ type: 'unload' }, { type: 'schedule', gen: s.gen, ms: ROUND_PAUSE_MS }],
          };
        }
        return {
          state: { kind: 'switching', gen: s.gen, channelId: s.channelId, order: s.order, nextIdx: s.modeIdx + 1, round: s.round },
          effects: [{ type: 'unload' }, { type: 'schedule', gen: s.gen, ms: NEXT_MODE_MS }],
        };
      }
      return same;

    case 'switching':
      if (e.type !== 'timer') return same;
      return {
        state: { kind: 'connecting', gen: s.gen, channelId: s.channelId, order: s.order, modeIdx: s.nextIdx, round: s.round },
        effects: [{ type: 'load', gen: s.gen, uri: uriOf(s.order[s.nextIdx], s.channelId, ctx) }],
      };

    case 'waiting':
      if (e.type !== 'timer') return same;
      return {
        state: { kind: 'connecting', gen: s.gen, channelId: s.channelId, order: s.order, modeIdx: 0, round: s.round + 1 },
        effects: [{ type: 'load', gen: s.gen, uri: uriOf(s.order[0], s.channelId, ctx) }],
      };

    case 'live':
      if (e.type === 'paused') return { state: { ...s, kind: 'paused' }, effects: [] };
      if (e.type !== 'lost' && e.type !== 'failed') return same;
      return {
        state: { kind: 'dropped', gen: s.gen, channelId: s.channelId, mode: s.mode },
        effects: [{ type: 'unload' }, { type: 'schedule', gen: s.gen, ms: RECONNECT_MS }],
      };

    case 'paused':
      if (e.type === 'resumed') return { state: { ...s, kind: 'live' }, effects: [] };
      if (e.type !== 'lost' && e.type !== 'failed') return same;
      return {
        state: { kind: 'dropped', gen: s.gen, channelId: s.channelId, mode: s.mode },
        effects: [{ type: 'unload' }, { type: 'schedule', gen: s.gen, ms: RECONNECT_MS }],
      };

    case 'dropped': {
      if (e.type !== 'timer') return same;
      const order = modeOrder(s.mode);
      return {
        state: { kind: 'connecting', gen: s.gen, channelId: s.channelId, order, modeIdx: 0, round: 0 },
        effects: [{ type: 'load', gen: s.gen, uri: uriOf(order[0], s.channelId, ctx) }],
      };
    }

    default:
      return same;
  }
}
