import type { TokenGroup } from '../weather/metar';

export type Scheme = 'dark' | 'light';

type Chip = { bg: string; fg: string };

/** Egy téma: a felület, a térkép és az állapotsor színei. A kulcsok szerepet írnak le, nem színt. */
export type Theme = {
  scheme: Scheme;
  mapStyle: string;
  statusBar: 'light' | 'dark';
  bg: string;
  mapBase: string;
  surface: string;
  surface2: string;
  /** A kártya hátoldala (StatCard). */
  surfaceAlt: string;
  border: string;
  /** Lista-elválasztó vonal. */
  divider: string;
  /** Fogantyú, szaggatott vonal, halvány keret. */
  handle: string;
  text: string;
  textMuted: string;
  accent: string;
  accentBg: string;
  accentText: string;
  /** Szöveg az `accent` színű háttéren. */
  onAccent: string;
  warn: string;
  warnBg: string;
  /** Szöveg a `warnBg` háttéren (szűrő-chip). */
  warnText: string;
  danger: string;
  dangerText: string;
  ok: string;
  live: string;
  liveText: string;
  backdrop: string;
  /** A fotónézegető háttere: mindkét módban sötét. */
  backdropStrong: string;
  primaryBtn: string;
  onPrimaryBtn: string;
  switchTrackOn: string;
  switchThumbOn: string;
  switchThumbOff: string;
  /** A kijelölt színminta kerete. */
  swatchRing: string;
  planeDefault: string;
  emergency: string;
  userLocation: string;
  /** A kiválasztott gép útvonalának szaggatott vonala. */
  routeLine: string;
  /** A megtett út vonala és pontja. */
  trail: string;
  /** Reptérnevek a térképen. */
  mapLabel: string;
  mapHalo: string;
  roleArr: string;
  roleDep: string;
  /** Útvonal-forrás jelzése: adatbázis / becsült. */
  dbSource: string;
  estSource: string;
  statusChip: { warn: Chip; danger: Chip; ok: Chip };
  /** A METAR-címkék színei csoportonként (Tanulás lap). */
  metarGroup: Record<TokenGroup, Chip>;
};

const dark: Theme = {
  scheme: 'dark',
  mapStyle: 'https://tiles.openfreemap.org/styles/dark',
  statusBar: 'light',
  bg: '#0B0F14',
  mapBase: '#0F151C',
  surface: '#161C24',
  surface2: '#1E2630',
  surfaceAlt: '#18202A',
  border: '#2A3440',
  divider: '#222B36',
  handle: '#3A4552',
  text: '#EEF2F6',
  textMuted: '#A3ADBA',
  accent: '#4DA3FF',
  accentBg: '#1E3A5C',
  accentText: '#CFE6FF',
  onAccent: '#0B0F14',
  warn: '#FFC285',
  warnBg: '#3A2A12',
  warnText: '#FFE2C2',
  danger: '#F87171',
  dangerText: '#FF8A8E',
  ok: '#4ADE80',
  live: '#FF5A5F',
  liveText: '#FF8A8E',
  backdrop: 'rgba(0,0,0,0.45)',
  backdropStrong: 'rgba(0,0,0,0.92)',
  primaryBtn: '#E8EEF5',
  onPrimaryBtn: '#0B0F14',
  switchTrackOn: '#2F6FB5',
  switchThumbOn: '#4DA3FF',
  switchThumbOff: '#7A8796',
  swatchRing: '#FFFFFF',
  planeDefault: '#FFC83D',
  emergency: '#F87171',
  userLocation: '#4DA3FF',
  routeLine: '#EEF2F6',
  trail: '#FFC83D',
  mapLabel: '#A3ADBA',
  mapHalo: '#000000',
  roleArr: '#4ADE80',
  roleDep: '#4DA3FF',
  dbSource: '#7FB8FF',
  estSource: '#FFC285',
  statusChip: {
    warn: { bg: '#FFC285', fg: '#1A1206' },
    danger: { bg: '#FF8A8E', fg: '#1A0606' },
    ok: { bg: '#4ADE80', fg: '#06180D' },
  },
  metarGroup: {
    type: { bg: '#1E2630', fg: '#EEF2F6' },
    station: { bg: '#1E2630', fg: '#EEF2F6' },
    time: { bg: '#1E2630', fg: '#EEF2F6' },
    wind: { bg: '#1E3A5C', fg: '#CFE6FF' },
    windVar: { bg: '#1E3A5C', fg: '#CFE6FF' },
    vis: { bg: '#123B38', fg: '#B8F2EA' },
    rvr: { bg: '#123B38', fg: '#B8F2EA' },
    wx: { bg: '#2E2350', fg: '#DDD0FF' },
    cloud: { bg: '#2A3440', fg: '#DCE3EA' },
    temp: { bg: '#3A2A12', fg: '#FFD9B0' },
    qnh: { bg: '#163A24', fg: '#BDF5CF' },
    trend: { bg: '#3A3412', fg: '#FFF0A8' },
    remark: { bg: '#1E2630', fg: '#A3ADBA' },
    unknown: { bg: '#3D1818', fg: '#FFC2C2' },
  },
};

const light: Theme = {
  scheme: 'light',
  mapStyle: 'https://tiles.openfreemap.org/styles/positron',
  statusBar: 'dark',
  bg: '#F4F6F8',
  mapBase: '#EEF1F4',
  surface: '#FFFFFF',
  surface2: '#F1F4F7',
  surfaceAlt: '#E9EEF3',
  border: '#D5DCE3',
  divider: '#E2E7ED',
  handle: '#B6C0CB',
  text: '#111827',
  textMuted: '#4B5563',
  accent: '#1D63C9',
  accentBg: '#DCEBFF',
  accentText: '#0B3D80',
  onAccent: '#FFFFFF',
  warn: '#8A5100',
  warnBg: '#FFF1DC',
  warnText: '#6B3F00',
  danger: '#DC2626',
  dangerText: '#B42318',
  ok: '#16A34A',
  live: '#E5484D',
  liveText: '#B42318',
  backdrop: 'rgba(15,23,42,0.35)',
  backdropStrong: 'rgba(0,0,0,0.92)',
  primaryBtn: '#111827',
  onPrimaryBtn: '#FFFFFF',
  switchTrackOn: '#8DB8F2',
  switchThumbOn: '#1D63C9',
  switchThumbOff: '#9AA5B1',
  swatchRing: '#111827',
  planeDefault: '#FFC83D',
  emergency: '#F87171',
  userLocation: '#1D63C9',
  routeLine: '#1F2937',
  trail: '#D97706',
  mapLabel: '#374151',
  mapHalo: '#FFFFFF',
  roleArr: '#15803D',
  roleDep: '#1D63C9',
  dbSource: '#1D4ED8',
  estSource: '#8A5100',
  statusChip: {
    warn: { bg: '#FDE7C7', fg: '#6B3F00' },
    danger: { bg: '#FEE2E2', fg: '#991B1B' },
    ok: { bg: '#DCFCE7', fg: '#14532D' },
  },
  metarGroup: {
    type: { bg: '#F1F4F7', fg: '#111827' },
    station: { bg: '#F1F4F7', fg: '#111827' },
    time: { bg: '#F1F4F7', fg: '#111827' },
    wind: { bg: '#DCEBFF', fg: '#0B3D80' },
    windVar: { bg: '#DCEBFF', fg: '#0B3D80' },
    vis: { bg: '#D5F5F0', fg: '#0B4F47' },
    rvr: { bg: '#D5F5F0', fg: '#0B4F47' },
    wx: { bg: '#ECE5FF', fg: '#3F2A85' },
    cloud: { bg: '#E6EBF0', fg: '#253241' },
    temp: { bg: '#FFE8CC', fg: '#6B3F00' },
    qnh: { bg: '#DCFCE7', fg: '#14532D' },
    trend: { bg: '#FFF6C2', fg: '#5C4A00' },
    remark: { bg: '#F1F4F7', fg: '#4B5563' },
    unknown: { bg: '#FEE2E2', fg: '#991B1B' },
  },
};

export const THEMES: Record<Scheme, Theme> = { dark, light };
