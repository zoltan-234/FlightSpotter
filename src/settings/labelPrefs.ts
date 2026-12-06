import type { Plane } from '../data/types';
import { DEFAULT_UNITS, fmtAlt, fmtSpeed, type Units } from '../format/units';
import type { KV } from '../schedule/quota';
import { createJsonPref } from './jsonPref';

/** A gépfeliratok testreszabása (Beállítások → Gépfeliratok). */

export type LabelField = 'callsign' | 'reg' | 'type' | 'alt' | 'speed' | 'vrate';
export const LABEL_FIELDS: LabelField[] = ['callsign', 'reg', 'type', 'alt', 'speed', 'vrate'];

export type ColorId = 'white' | 'yellow' | 'orange' | 'red' | 'pink' | 'purple' | 'blue' | 'teal' | 'green' | 'grey' | 'black';
export const PALETTE: Record<ColorId, string> = {
  white: '#EEF2F6',
  yellow: '#FFC83D',
  orange: '#FF9F43',
  red: '#FF6B6B',
  pink: '#FF8AD8',
  purple: '#B48CFF',
  blue: '#4DA3FF',
  teal: '#2DD4BF',
  green: '#4ADE80',
  grey: '#A3ADBA',
  black: '#111820',
};
export const COLOR_IDS = Object.keys(PALETTE) as ColorId[];
export const COLOR_NAMES: Record<ColorId, string> = {
  white: 'fehér', yellow: 'sárga', orange: 'narancs', red: 'piros', pink: 'rózsaszín',
  purple: 'lila', blue: 'kék', teal: 'türkiz', green: 'zöld', grey: 'szürke', black: 'fekete',
};

export type BgOpacity = 0.4 | 0.7 | 1;
export const BG_OPACITIES: BgOpacity[] = [0.4, 0.7, 1];

export type LabelPrefs = {
  enabled: boolean;
  fields: Record<LabelField, boolean>;
  textColor: ColorId;
  bg: boolean;
  bgColor: ColorId;
  bgOpacity: BgOpacity;
};

export const DEFAULT_LABEL_PREFS: LabelPrefs = {
  enabled: true,
  fields: { callsign: true, reg: false, type: false, alt: true, speed: false, vrate: false },
  textColor: 'white',
  bg: false,
  bgColor: 'black',
  bgOpacity: 0.7,
};

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null;
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const color = (v: unknown, d: ColorId): ColorId => (typeof v === 'string' && COLOR_IDS.includes(v as ColorId) ? (v as ColorId) : d);

/** Tárolt érték → beállítás; minden hibás mező az alapértelmezésre esik. */
export function parseLabelPrefs(v: unknown): LabelPrefs {
  const d = DEFAULT_LABEL_PREFS;
  if (!isObj(v)) return d;
  const f = isObj(v.fields) ? v.fields : {};
  return {
    enabled: bool(v.enabled, d.enabled),
    fields: Object.fromEntries(LABEL_FIELDS.map((k) => [k, bool(f[k], d.fields[k])])) as Record<LabelField, boolean>,
    textColor: color(v.textColor, d.textColor),
    bg: bool(v.bg, d.bg),
    bgColor: color(v.bgColor, d.bgColor),
    bgOpacity: BG_OPACITIES.includes(v.bgOpacity as BgOpacity) ? (v.bgOpacity as BgOpacity) : d.bgOpacity,
  };
}

const fin = (n?: number) => (n !== undefined && Number.isFinite(n) ? n : undefined);

/** A lajstrom és a hívójel ugyanaz-e (magángépnél a hívójel gyakran a kötőjel nélküli lajstrom). */
const sameId = (a?: string, b?: string) => !!a && !!b && a.replace(/-/g, '').toUpperCase() === b.replace(/-/g, '').toUpperCase();

/** A felirat szövege: 1. sor azonosítók, 2. sor mozgás; az üres sor kimarad. */
export function labelText(p: Plane, fields: Record<LabelField, boolean>, units: Units = DEFAULT_UNITS): string {
  const alt = fin(p.altFt);
  const gs = fin(p.gsKt);
  const vr = fin(p.vrateFpm);
  // Hívójel nélkül a lajstrom (ha az sincs, a hex) áll a helyén – ahogy eddig is.
  const name = p.callsign ?? p.reg ?? p.hex;
  const line1 = [
    fields.callsign ? name : undefined,
    fields.reg && !(fields.callsign && sameId(name, p.reg)) ? p.reg : undefined,
    fields.type ? p.type : undefined,
  ];
  const line2 = [
    fields.alt ? (p.onGround ? 'földön' : alt !== undefined ? fmtAlt(alt, units.alt) : undefined) : undefined,
    fields.speed && gs !== undefined ? fmtSpeed(gs, units.speed) : undefined,
    fields.vrate && vr !== undefined ? (vr > 100 ? '↑' : vr < -100 ? '↓' : undefined) : undefined,
  ];
  return [line1, line2]
    .map((l) => l.filter(Boolean).join(' · '))
    .filter(Boolean)
    .join('\n');
}

function luminance(hex: string): number {
  const n = parseInt(hex.replace('#', ''), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/** WCAG kontrasztarány két „#RRGGBB” szín között (1–21). */
export function contrastRatio(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

export const LABEL_PREFS_KEY = 'settings.labels';

export const createLabelPrefsStore = (kv: KV) => createJsonPref(kv, LABEL_PREFS_KEY, parseLabelPrefs, DEFAULT_LABEL_PREFS);
