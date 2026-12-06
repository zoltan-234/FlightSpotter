/** Az AeroDataBox havi kerete a RapidAPI válaszfejlécekből. */

export type Quota = { limit: number; remaining: number; resetAtMs: number; updatedAtMs: number };
export type KV = {
  getItem(k: string): Promise<string | null>;
  setItem(k: string, v: string): Promise<void>;
  removeItem?(k: string): Promise<void>;
};

/** Ennél kevesebb maradéknál nincs automatikus lekérés, csak kézi. */
export const QUOTA_MIN_AUTO = 20;
const KEY = 'schedule.quota';

const int = (v: string | null) => {
  if (v === null || !/^\s*\d+\s*$/.test(v)) return undefined;
  return Number(v);
};

export function parseQuota(headers: { get(name: string): string | null }, nowMs: number): Quota | null {
  const limit = int(headers.get('x-ratelimit-api-units-limit'));
  const remaining = int(headers.get('x-ratelimit-api-units-remaining'));
  const reset = int(headers.get('x-ratelimit-api-units-reset'));
  if (limit === undefined || remaining === undefined || reset === undefined) return null;
  return { limit, remaining, resetAtMs: nowMs + reset * 1000, updatedAtMs: nowMs };
}

export function canAutoFetch(q: Quota | null, nowMs: number): boolean {
  if (!q || nowMs >= q.resetAtMs) return true;
  return q.remaining >= QUOTA_MIN_AUTO;
}

const hhmm = (ms: number) => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export function quotaText(q: Quota | null, nowMs: number, hasKey: boolean): string {
  if (!hasKey) return 'Nincs beállítva kulcs';
  if (!q) return 'Még nem volt lekérés';
  if (nowMs >= q.resetAtMs) return 'A keret újraindult, még nincs friss adat';
  const reset = new Date(q.resetAtMs).toLocaleDateString('hu-HU', { month: 'short', day: 'numeric' });
  return `${q.remaining} / ${q.limit} egység maradt · újraindul: ${reset} · frissítve: ${hhmm(q.updatedAtMs)}`;
}

const isQuota = (v: unknown): v is Quota =>
  typeof v === 'object' && v !== null &&
  (['limit', 'remaining', 'resetAtMs', 'updatedAtMs'] as const).every(
    (k) => typeof (v as Record<string, unknown>)[k] === 'number' && Number.isFinite((v as Record<string, number>)[k]),
  );

export function createQuotaStore(kv: KV) {
  return {
    async load(): Promise<Quota | null> {
      try {
        const raw = await kv.getItem(KEY);
        if (!raw) return null;
        const v: unknown = JSON.parse(raw);
        return isQuota(v) ? v : null;
      } catch {
        return null;
      }
    },
    async save(q: Quota): Promise<void> {
      try {
        await kv.setItem(KEY, JSON.stringify(q));
      } catch {
        // a mentés hiánya csak annyit jelent, hogy a számláló régebbi
      }
    },
    /** Kulcscserénél: a régi kulcs kerete ne blokkolja az újat. A `'null'` betöltve „nincs adat”. */
    async clear(): Promise<void> {
      try {
        await kv.setItem(KEY, 'null');
      } catch {
        // legfeljebb a régi keret látszik a következő lekérésig
      }
    },
  };
}
