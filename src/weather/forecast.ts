import { createCachedJson } from '../data/cachedFetch';

export type WindUnit = 'kmh' | 'kn';

export type Current = {
  timeMs: number;
  temp: number | null;
  feels: number | null;
  humidity: number | null;
  code: number | null;
  isDay: boolean;
  windSpeed: number | null;
  windDir: number | null;
  gusts: number | null;
  pressure: number | null;
  visibilityKm: number | null;
  precip: number | null;
};
export type Hour = { timeMs: number; temp: number | null; code: number | null; precipProb: number | null; isDay: boolean };
export type Day = {
  dateIso: string;
  code: number | null;
  min: number | null;
  max: number | null;
  precipProb: number | null;
  windMax: number | null;
  sunrise: string | null;
  sunset: string | null;
};
export type Forecast = { current: Current; hourly: Hour[]; daily: Day[]; timezone: string; utcOffsetSec: number };

const CURRENT = 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m,wind_direction_10m,wind_gusts_10m,surface_pressure,visibility,precipitation';
const HOURLY = 'temperature_2m,weather_code,precipitation_probability,is_day';
const DAILY = 'weather_code,temperature_2m_min,temperature_2m_max,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset';

/** A gyorsítótárazás miatt többet tartunk meg; a megjelenítés vágja le a mostani órától 24-re. */
const HOURS_KEPT = 48;
const TTL_MS = 10 * 60_000;

export function forecastUrl(lat: number, lon: number, wind: WindUnit): string {
  return (
    'https://api.open-meteo.com/v1/forecast' +
    `?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}` +
    `&current=${CURRENT}&hourly=${HOURLY}&daily=${DAILY}` +
    `&timezone=auto&forecast_days=7&wind_speed_unit=${wind}`
  );
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const arr = (o: Obj | undefined, k: string): unknown[] => (o && Array.isArray(o[k]) ? (o[k] as unknown[]) : []);

/** Helyi idejű ISO (offset nélkül, pl. „2026-12-06T19:15”) → ezredmásodperc. */
function localMs(v: unknown, offsetSec: number): number | null {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null;
  const ms = Date.parse(`${v}:00Z`);
  return Number.isFinite(ms) ? ms - offsetSec * 1000 : null;
}

/** „2026-12-06T07:21” → „7:21”. */
function clock(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const m = /T(\d{2}):(\d{2})$/.exec(v);
  return m ? `${Number(m[1])}:${m[2]}` : null;
}

/** Open-Meteo forecast-válasz → a megjelenítendő adatok. Megbízhatatlan bemenet; mostani adat nélkül null. */
export function parseForecast(json: unknown, nowMs: number): Forecast | null {
  if (!isObj(json) || !isObj(json.current)) return null;
  const off = num(json.utc_offset_seconds) ?? 0;
  const c = json.current;
  const timeMs = localMs(c.time, off);
  if (timeMs === null) return null;
  const vis = num(c.visibility);
  const current: Current = {
    timeMs,
    temp: num(c.temperature_2m),
    feels: num(c.apparent_temperature),
    humidity: num(c.relative_humidity_2m),
    code: num(c.weather_code),
    isDay: c.is_day === 1,
    windSpeed: num(c.wind_speed_10m),
    windDir: num(c.wind_direction_10m),
    gusts: num(c.wind_gusts_10m),
    pressure: num(c.surface_pressure),
    visibilityKm: vis === null ? null : Math.round(vis / 100) / 10,
    precip: num(c.precipitation),
  };

  const h = isObj(json.hourly) ? json.hourly : undefined;
  const hourly: Hour[] = [];
  arr(h, 'time').forEach((t, i) => {
    const ms = localMs(t, off);
    if (ms === null || ms + 3_600_000 <= nowMs || hourly.length >= HOURS_KEPT) return;
    hourly.push({
      timeMs: ms,
      temp: num(arr(h, 'temperature_2m')[i]),
      code: num(arr(h, 'weather_code')[i]),
      precipProb: num(arr(h, 'precipitation_probability')[i]),
      isDay: arr(h, 'is_day')[i] === 1,
    });
  });

  const d = isObj(json.daily) ? json.daily : undefined;
  const daily: Day[] = [];
  arr(d, 'time').forEach((t, i) => {
    if (typeof t !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(t)) return;
    daily.push({
      dateIso: t,
      code: num(arr(d, 'weather_code')[i]),
      min: num(arr(d, 'temperature_2m_min')[i]),
      max: num(arr(d, 'temperature_2m_max')[i]),
      precipProb: num(arr(d, 'precipitation_probability_max')[i]),
      windMax: num(arr(d, 'wind_speed_10m_max')[i]),
      sunrise: clock(arr(d, 'sunrise')[i]),
      sunset: clock(arr(d, 'sunset')[i]),
    });
  });

  return { current, hourly, daily, timezone: typeof json.timezone === 'string' ? json.timezone : '', utcOffsetSec: off };
}

/** Előrejelzés helyenként: 10 perces gyorsítótár, 10 s időkorlát; hiba vagy feldolgozhatatlan válasz → „error”. */
export function createForecastClient(deps: { fetchFn: (url: string, init?: RequestInit) => Promise<Response>; nowMs?: () => number }) {
  const now = deps.nowMs ?? Date.now;
  const cached = createCachedJson<Forecast>({
    fetchFn: deps.fetchFn,
    parse: (j) => parseForecast(j, now()),
    ttlMs: TTL_MS,
    timeoutMs: 10_000,
    nowMs: now,
  });
  return {
    async get(lat: number, lon: number, wind: WindUnit, opts?: { fresh?: boolean }): Promise<Forecast | 'error'> {
      const key = `${lat.toFixed(2)},${lon.toFixed(2)},${wind}`;
      const r = await cached.getResult(key, forecastUrl(lat, lon, wind), opts?.fresh);
      return r.ok && r.value ? r.value : 'error';
    },
  };
}
