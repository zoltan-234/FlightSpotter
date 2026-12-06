import { useCallback, useEffect, useRef, useState } from 'react';
import type { ScheduleResult } from './client';
import type { Flight } from './fids';

export type ScheduleState =
  | { kind: 'off' }
  | { kind: 'loading' }
  | { kind: 'ok'; flights: Flight[]; fetchedAtMs: number }
  | { kind: 'none'; reason: 'nokey' | 'quota' | 'badkey' | 'error' };

type Client = { get(icao: string, o?: { force?: boolean }): Promise<ScheduleResult> };

/** A kiválasztott reptér menetrendje: belépéskor (és kulcscserénél) egyszer, utána csak kézi frissítésre. A kliens legyen stabil (useMemo). */
export function useSchedule(opts: { icao: string | null; client: Client }): {
  state: ScheduleState;
  refresh(): void;
  /** Kézi frissítés folyamatban (azonnali visszajelzéshez). */
  refreshing: boolean;
} {
  const { icao } = opts;
  const [state, setState] = useState<ScheduleState>(icao ? { kind: 'loading' } : { kind: 'off' });
  const clientRef = useRef(opts.client);
  clientRef.current = opts.client;
  // Minden reptér saját munkamenet: a régi reptér késve érkező válasza nem írhat ide.
  const session = useRef(0);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const id = ++session.current;
    setRefreshing(false);
    if (!icao) {
      setState({ kind: 'off' });
      return;
    }
    setState({ kind: 'loading' });
    clientRef.current.get(icao).then(
      (r) => { if (session.current === id) setState(r); },
      () => { if (session.current === id) setState({ kind: 'none', reason: 'error' }); },
    );
    // Új kliens = új kulcs: a régi kulcs hibaállapota ne maradjon kint.
  }, [icao, opts.client]);

  const refresh = useCallback(() => {
    if (!icao) return;
    const id = session.current;
    setRefreshing(true);
    clientRef.current.get(icao, { force: true }).then(
      (r) => {
        if (session.current !== id) return;
        setRefreshing(false);
        // Sikertelen frissítésnél a meglévő menetrend marad.
        setState((prev) => (r.kind === 'ok' || prev.kind !== 'ok' ? r : prev));
      },
      () => { if (session.current === id) setRefreshing(false); },
    );
  }, [icao]);

  return { state, refresh, refreshing };
}

const hhmm = (ms: number) => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export function scheduleStatusText(s: ScheduleState): string {
  switch (s.kind) {
    case 'loading':
      return 'Menetrend betöltése…';
    case 'ok':
      return `Menetrend: ${hhmm(s.fetchedAtMs)}`;
    case 'none':
      return s.reason === 'quota'
        ? 'Elfogyott a havi keret – becslés'
        : s.reason === 'badkey'
          ? 'Hibás kulcs – becslés'
          : s.reason === 'error'
            ? 'Menetrend nem elérhető – becslés'
            : '';
    default:
      return '';
  }
}
