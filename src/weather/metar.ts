/** Egy METAR-darab csoportja: ez dönti el a címke színét és a magyarázatot. */
export type TokenGroup =
  | 'type'
  | 'station'
  | 'time'
  | 'wind'
  | 'windVar'
  | 'vis'
  | 'rvr'
  | 'wx'
  | 'cloud'
  | 'temp'
  | 'qnh'
  | 'trend'
  | 'remark'
  | 'unknown';

export type Token = { raw: string; group: TokenGroup; value?: unknown };
export type Wind = { dirDeg: number | 'VRB'; speedKt: number; gustKt?: number; varFrom?: number; varTo?: number };
export type Cloud = { cover: 'FEW' | 'SCT' | 'BKN' | 'OVC' | 'VV'; baseFt?: number; type?: 'CB' | 'TCU' };
export type MetarSummary = {
  station?: string;
  time?: { day: number; hour: number; minute: number };
  auto: boolean;
  nil: boolean;
  wind?: Wind;
  visM?: number;
  /** M: kevesebb mint, P: több mint (a mérőeszköz határa). */
  visQualifier?: 'less' | 'more';
  cavok: boolean;
  wx: string[];
  clouds: Cloud[];
  noClouds?: 'NSC' | 'NCD' | 'SKC' | 'CLR';
  tempC?: number;
  dewC?: number;
  qnhHpa?: number;
  trend?: string;
};

const KT_PER_MPS = 1.944;
const KT_PER_KMH = 0.54;
const M_PER_SM = 1609;

const RE = {
  time: /^(\d{2})(\d{2})(\d{2})Z$/,
  wind: /^(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?(KT|MPS|KMH)$/,
  windVar: /^(\d{3})V(\d{3})$/,
  vis: /^(\d{4})(NDV)?$/,
  visDir: /^(\d{4})(N|NE|E|SE|S|SW|W|NW)$/,
  visSm: /^(M|P)?(?:(\d+) )?(?:(\d+)|(\d+)\/(\d+))SM$/,
  rvr: /^R\d{2}[LRC]?\/[PM]?\d{4}(?:V[PM]?\d{4})?(?:FT)?[UDN]?$/,
  wx: /^(-|\+|VC)?(MI|PR|BC|DR|BL|SH|TS|FZ)?((?:DZ|RA|SN|SG|IC|PL|GR|GS|UP|BR|FG|FU|VA|DU|SA|HZ|PO|SQ|FC|SS|DS)*)$/,
  cloud: /^(FEW|SCT|BKN|OVC)(\d{3}|\/\/\/)(CB|TCU|\/\/\/)?$/,
  vv: /^VV(\d{3}|\/\/\/)$/,
  temp: /^(M?\d{2})\/(M?\d{2})?$/,
  qnh: /^Q(\d{4})$/,
  altim: /^A(\d{4})$/,
};

const signed = (s: string) => (s.startsWith('M') ? -Number(s.slice(1)) : Number(s));
const toKt = (v: number, unit: string) => Math.round(unit === 'MPS' ? v * KT_PER_MPS : unit === 'KMH' ? v * KT_PER_KMH : v);

/**
 * A nyers METAR-szöveg darabokra bontva és értelmezve. Megbízhatatlan bemenet: soha nem dob,
 * az ismeretlen darab „unknown” csoportba kerül, a hiányzó rész az összefoglalóból kimarad.
 */
export function parseMetar(raw: string): { tokens: Token[]; summary: MetarSummary } {
  const s: MetarSummary = { auto: false, nil: false, cavok: false, wx: [], clouds: [] };
  const tokens: Token[] = [];
  const trend: string[] = [];
  let mode: 'body' | 'trend' | 'remark' = 'body';

  // Az amerikai vegyes tört („1 1/2SM”) egyetlen darab.
  const words = raw
    .trim()
    .replace(/\b(\d) (\d\/\dSM)\b/g, '$1_$2')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.replace(/^(\d)_/, '$1 '));
  for (const w of words) {
    const add = (group: TokenGroup, value?: unknown) => tokens.push(value === undefined ? { raw: w, group } : { raw: w, group, value });
    let m: RegExpMatchArray | null;

    if (mode === 'remark' || w === 'RMK') {
      mode = 'remark';
      add('remark');
    } else if (mode === 'trend' || w === 'NOSIG' || w === 'TEMPO' || w === 'BECMG') {
      mode = 'trend';
      trend.push(w);
      add('trend');
    } else if (w === 'METAR' || w === 'SPECI' || w === 'COR') {
      add('type');
    } else if (w === 'AUTO') {
      s.auto = true;
      add('type');
    } else if (w === 'NIL') {
      s.nil = true;
      add('type');
    } else if (!s.station && !s.time && /^[A-Z][A-Z0-9]{3}$/.test(w)) {
      s.station = w;
      add('station');
    } else if ((m = w.match(RE.time))) {
      s.time = { day: Number(m[1]), hour: Number(m[2]), minute: Number(m[3]) };
      add('time', s.time);
    } else if ((m = w.match(RE.wind))) {
      s.wind = {
        dirDeg: m[1] === 'VRB' ? 'VRB' : Number(m[1]),
        speedKt: toKt(Number(m[2]), m[4]),
        ...(m[3] ? { gustKt: toKt(Number(m[3]), m[4]) } : {}),
      };
      add('wind', s.wind);
    } else if ((m = w.match(RE.windVar))) {
      if (s.wind) Object.assign(s.wind, { varFrom: Number(m[1]), varTo: Number(m[2]) });
      add('windVar', { from: Number(m[1]), to: Number(m[2]) });
    } else if (w === 'CAVOK') {
      s.cavok = true;
      s.visM = 10000;
      add('vis', 10000);
    } else if ((m = w.match(RE.vis))) {
      const v = Number(m[1]) === 9999 ? 10000 : Number(m[1]);
      s.visM ??= v;
      add('vis', v);
    } else if ((m = w.match(RE.visDir))) {
      add('vis', { m: Number(m[1]), dir: m[2] });
    } else if ((m = w.match(RE.visSm))) {
      const whole = m[2] !== undefined ? Number(m[2]) : 0;
      const sm = whole + (m[3] !== undefined ? Number(m[3]) : Number(m[4]) / Number(m[5]));
      const v = Math.round((sm * M_PER_SM) / 50) * 50;
      if (s.visM === undefined) {
        s.visM = v;
        if (m[1]) s.visQualifier = m[1] === 'M' ? 'less' : 'more';
      }
      add('vis', v);
    } else if (RE.rvr.test(w)) {
      add('rvr');
    } else if ((m = w.match(RE.cloud))) {
      const c: Cloud = { cover: m[1] as Cloud['cover'] };
      if (m[2] !== '///') c.baseFt = Number(m[2]) * 100;
      if (m[3] === 'CB' || m[3] === 'TCU') c.type = m[3];
      s.clouds.push(c);
      add('cloud', c);
    } else if ((m = w.match(RE.vv))) {
      const c: Cloud = m[1] === '///' ? { cover: 'VV' } : { cover: 'VV', baseFt: Number(m[1]) * 100 };
      s.clouds.push(c);
      add('cloud', c);
    } else if (w === 'NSC' || w === 'NCD' || w === 'SKC' || w === 'CLR') {
      s.noClouds = w;
      add('cloud');
    } else if ((m = w.match(RE.temp))) {
      s.tempC = signed(m[1]);
      if (m[2]) s.dewC = signed(m[2]);
      add('temp', { t: s.tempC, d: s.dewC });
    } else if ((m = w.match(RE.qnh))) {
      s.qnhHpa = Number(m[1]);
      add('qnh', s.qnhHpa);
    } else if ((m = w.match(RE.altim))) {
      s.qnhHpa = Math.round((Number(m[1]) / 100) * 33.8639);
      add('qnh', s.qnhHpa);
    } else if ((m = w.match(RE.wx)) && (m[2] || m[3])) {
      s.wx.push(w);
      add('wx');
    } else {
      add('unknown');
    }
  }
  if (trend.length) s.trend = trend.join(' ');
  return { tokens, summary: s };
}
