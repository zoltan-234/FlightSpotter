import type { Theme } from '../theme/tokens';
import type { RadioState } from './radioMachine';

export type RadioTone = 'live' | 'busy' | 'warn' | 'idle';

export function radioStatusText(s: RadioState): { text: string; tone: RadioTone } {
  switch (s.kind) {
    case 'idle':
      return { text: 'koppints a hallgatáshoz', tone: 'idle' };
    case 'connecting':
    case 'switching':
      return { text: 'Csatlakozás…', tone: 'busy' };
    case 'live':
      return { text: 'ÉLŐ', tone: 'live' };
    case 'paused':
      return { text: 'Szünetel – koppints a folytatáshoz', tone: 'idle' };
    case 'dropped':
      return { text: 'Megszakadt – újra 3 mp', tone: 'warn' };
    case 'waiting':
      return { text: 'Nem elérhető – újra 5 mp', tone: 'warn' };
  }
}

/** Az állapotszöveg színe hangnemenként (a pöttyök és keretek a `t.live`-ot használják). */
export const toneOf = (t: Theme): Record<RadioTone, string> => ({ live: t.liveText, busy: t.textMuted, warn: t.warn, idle: t.textMuted });
