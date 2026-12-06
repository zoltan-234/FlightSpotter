import type { Units } from '../format/units';
import type { KV } from '../schedule/quota';
import { createJsonPref, usePref } from './jsonPref';

/** Egyetlen választás mindenhol: metrikus (m, km/h, m/s, km) vagy repülős (ft, kt, ft/perc, NM). */
export type UnitSystem = 'metric' | 'aviation';
export const DEFAULT_UNIT_SYSTEM: UnitSystem = 'metric';

const UNITS: Record<UnitSystem, Units> = {
  metric: { alt: 'm', speed: 'kmh', vrate: 'ms', dist: 'km' },
  aviation: { alt: 'ft', speed: 'kt', vrate: 'fpm', dist: 'nm' },
};
export const unitsOf = (s: UnitSystem): Units => UNITS[s];
/** A kártyák hátlapjára: a másik rendszer. */
export const otherUnits = (s: UnitSystem): Units => UNITS[s === 'metric' ? 'aviation' : 'metric'];

const KEY = 'settings.units';
const isSystem = (v: unknown): v is UnitSystem => v === 'metric' || v === 'aviation';

const parseUnit = (v: unknown): UnitSystem => (isSystem(v) ? v : DEFAULT_UNIT_SYSTEM);

export const createUnitStore = (kv: KV) => createJsonPref(kv, KEY, parseUnit, DEFAULT_UNIT_SYSTEM);

/** A mértékegység-választás: indulásnál betölti, változáskor azonnal érvényes és elmenti. */
export function useUnitSystem(kv: KV): { system: UnitSystem; setSystem(s: UnitSystem): void } {
  const [system, setSystem] = usePref(kv, KEY, parseUnit, DEFAULT_UNIT_SYSTEM);
  return { system, setSystem };
}
