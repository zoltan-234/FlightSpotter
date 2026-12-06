import type { FeedStatus } from '../data/usePlanePolling';

/** A felületen csak magyar szöveg jelenjen meg: a nyers (angol) hálózati hibát általános üzenet váltja. */
const KNOWN_MESSAGES = new Set(['Elfogyott a lekérési keret']);
const friendly = (m: string) => (KNOWN_MESSAGES.has(m) ? m : 'A források most nem érhetők el');

export type StatusTone = 'ok' | 'warn' | 'error' | 'muted';

export function statusText(s: FeedStatus, nowMs: number): { text: string; tone: StatusTone } {
  switch (s.kind) {
    case 'loading':
      return { text: 'Csatlakozás…', tone: 'muted' };
    case 'error':
      return { text: 'API hiba – újra…', tone: 'error' };
    case 'ok': {
      if (s.usedFallback) return { text: `${s.count} gép · Tartalék: ${s.provider}`, tone: 'warn' };
      const age = Math.max(0, Math.round((nowMs - s.lastOkMs) / 1000));
      return { text: `${s.count} gép · ${s.provider} · ${age} mp`, tone: 'ok' };
    }
  }
}

/** Képernyőolvasónak: a másodpercenként változó kor nélkül, hogy ne olvassa fel folyton. */
export function statusA11yLabel(s: FeedStatus): string {
  if (s.kind === 'error' && s.message) return `${statusText(s, 0).text} · ${friendly(s.message)}`;
  if (s.kind !== 'ok') return statusText(s, 0).text;
  return s.usedFallback ? `${s.count} gép · Tartalék: ${s.provider}` : `${s.count} gép · ${s.provider}`;
}

/** A tömör jelző: csak a gépszám (betöltéskor „…”, hibánál „!”), a pötty színéhez a tónussal. */
export function statusShort(s: FeedStatus): { text: string; tone: StatusTone } {
  switch (s.kind) {
    case 'loading':
      return { text: '…', tone: 'muted' };
    case 'error':
      return { text: '!', tone: 'error' };
    case 'ok':
      return { text: `${s.count} db`, tone: s.usedFallback ? 'warn' : 'ok' };
  }
}

/** A jelzőre koppintva lecsúszó buborék sorai. */
export function statusDetail(s: FeedStatus, nowMs: number): string[] {
  switch (s.kind) {
    case 'loading':
      return ['Csatlakozás…'];
    case 'error':
      return s.message ? ['API hiba – újra…', friendly(s.message)] : ['API hiba – újra…'];
    case 'ok': {
      const age = Math.max(0, Math.round((nowMs - s.lastOkMs) / 1000));
      const role = s.usedFallback ? 'tartalék – az elsődleges most nem elérhető' : 'elsődleges';
      return [`${s.count} gép a környéken`, `Forrás: ${s.provider} (${role})`, `Frissítve ${age} mp-e`];
    }
  }
}
