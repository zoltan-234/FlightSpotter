import { compassOf, fmtAlt, intHu, type Units } from '../format/units';
import { parseMetar, type Cloud, type MetarSummary, type Token, type TokenGroup, type Wind } from './metar';

/** A METAR-darabok neve csoportonként. */
export const GROUP_NAMES: Record<TokenGroup, string> = {
  type: 'Jelentés típusa',
  station: 'Reptér',
  time: 'Időpont',
  wind: 'Szél',
  windVar: 'Szélirány-ingadozás',
  vis: 'Látás',
  rvr: 'Pályamenti látás (RVR)',
  wx: 'Időjárási jelenség',
  cloud: 'Felhőzet',
  temp: 'Hőmérséklet és harmatpont',
  qnh: 'Légnyomás (QNH)',
  trend: 'Várható változás (trend)',
  remark: 'Megjegyzés',
  unknown: 'Ismeretlen jelölés',
};

/** Általában hogyan kell olvasni (csoportonként). */
const HOW_TO: Record<TokenGroup, string> = {
  type:
    'METAR: rendszeres jelentés, a legtöbb repülőtéren félóránként. SPECI: rendkívüli jelentés hirtelen változáskor. AUTO: automata állomás mérte. COR: javított jelentés. NIL: a jelentés hiányzik.',
  station: 'Négybetűs ICAO-kód. Az első betű a térséget jelöli (L = Dél-Európa), a második gyakran az országot (LH = Magyarország).',
  time: 'Hat számjegy és egy Z: a hónap napja, óra, perc, egyezményes világidőben (UTC, „Zulu”). Magyar idő télen UTC+1, nyáron UTC+2.',
  wind:
    'Az első három számjegy az irány, AHONNAN fúj (fokban, 010 = észak felől), a következő kettő a sebesség csomóban (KT; 1 csomó ≈ 1,85 km/h). G után a széllökés. VRB: változó irány. 00000KT: szélcsend. A rádióban: „wind 030 degrees 5 knots”.',
  windVar: 'Két irány V betűvel: a szél iránya e kettő között ingadozik, pl. 250V320.',
  vis:
    'Négy számjegy méterben; 9999 = 10 km vagy több. Mögötte égtáj (pl. 1500SW): abban az irányban a legkisebb látás. Amerikában mérföldben (SM). CAVOK: minden rendben – legalább 10 km látás, nincs felhő 5000 láb alatt, nincs zivatarfelhő és jelentős időjárás.',
  rvr: 'R, a pálya jele, perjel, majd a pályán mérhető látás méterben, pl. R04/0400N. P = több mint, M = kevesebb mint; a végén U = javul, D = romlik, N = nem változik.',
  wx:
    'Előtte az erősség: - gyenge, + erős, VC a környéken. Leíró: SH zápor, TS zivatar, FZ fagyos, BC foltokban, MI sekély. Jelenség: RA eső, SN hó, DZ szitálás, FG köd, BR pára, HZ homály, GR jégeső.',
  cloud:
    'Fedettség nyolcadokban: FEW kevés (1–2/8), SCT szórványos (3–4/8), BKN erősen felhős (5–7/8), OVC borult (8/8). Utána a felhőalap száz lábban (012 = 1200 láb ≈ 370 m). CB zivatarfelhő, TCU tornyos gomolyfelhő. VV: függőleges látás, az ég nem látszik. NSC: nincs jelentős felhő.',
  temp: 'Hőmérséklet / harmatpont Celsius-fokban, M = mínusz. Ha a kettő közel van egymáshoz, köd vagy alacsony felhő valószínű.',
  qnh:
    'Q után a légnyomás hektopascalban, ezt állítják be a pilóták a magasságmérőn, hogy az a tengerszint feletti magasságot mutassa. Amerikában A és higanyhüvelyk (A2992 = 29,92). A rádióban számjegyenként mondják: „QNH one zero one three”.',
  trend: 'A következő két órára: NOSIG = nem várható jelentős változás, TEMPO = átmenetileg, BECMG = tartósan erre változik. Utána ugyanolyan jelölések jönnek, mint a jelentésben.',
  remark: 'RMK után helyi megjegyzések; főleg az amerikai repterek használják (pl. AO2 = automata állomás csapadékérzékelővel).',
  unknown: 'Ritka vagy hibás jelölés, amit az app nem ismer. A /// a hiányzó adatot jelzi (pl. ha az automata nem tudta mérni).',
};

const COVER_HU: Record<Cloud['cover'], string> = {
  FEW: 'kevés felhő',
  SCT: 'szórványos felhőzet',
  BKN: 'erősen felhős',
  OVC: 'borult',
  VV: 'függőleges látás',
};

const INTENSITY: Record<string, string> = { '-': 'gyenge ', '+': 'erős ', VC: 'a környéken ' };
const DESCRIPTOR: Record<string, string> = {
  MI: 'sekély ',
  PR: 'részleges ',
  BC: 'foltokban ',
  DR: 'alacsony hordású ',
  BL: 'magas hordású ',
  SH: 'zápor',
  TS: 'zivatar',
  FZ: 'fagyos ',
};
const PHENOMENON: Record<string, string> = {
  DZ: 'szitálás',
  RA: 'eső',
  SN: 'hó',
  SG: 'szemcsés hó',
  IC: 'jégtűk',
  PL: 'jégdara',
  GR: 'jégeső',
  GS: 'apró jégeső',
  UP: 'ismeretlen csapadék',
  BR: 'pára',
  FG: 'köd',
  FU: 'füst',
  VA: 'vulkáni hamu',
  DU: 'por',
  SA: 'homok',
  HZ: 'homály',
  PO: 'porforgatag',
  SQ: 'szélroham',
  FC: 'tölcsérfelhő',
  SS: 'homokvihar',
  DS: 'porvihar',
};

/** Pl. „-RA” → „gyenge eső”, „FZFG” → „fagyos köd”, „TSRA” → „zivatar, eső”. */
export function wxText(code: string): string {
  const m = code.match(/^(-|\+|VC)?(MI|PR|BC|DR|BL|SH|TS|FZ)?((?:[A-Z]{2})*)$/);
  if (!m) return code;
  const ph = (m[3].match(/.{2}/g) ?? []).map((p) => PHENOMENON[p] ?? p);
  const d = m[2] ? DESCRIPTOR[m[2]] : '';
  let body: string;
  if (m[2] === 'SH' || m[2] === 'TS') body = ph.length ? `${d}, ${ph.join(', ')}` : d;
  else body = d + (ph.join(', ') || '');
  return ((m[1] ? INTENSITY[m[1]] : '') + body).trim();
}

const pad3 = (n: number) => String(n).padStart(3, '0');
const kmh = (kt: number) => Math.round(kt * 1.852);
const ktText = (kt: number, units: Units) => (units.speed === 'kmh' ? `${kt} csomó (${kmh(kt)} km/h)` : `${kt} csomó`);

function windText(w: Wind, units: Units): string {
  if (w.speedKt === 0 && !w.gustKt) return 'szélcsend';
  const dir = w.dirDeg === 'VRB' ? 'változó irányú' : `${pad3(w.dirDeg)}° felől`;
  let s = `${dir}, ${ktText(w.speedKt, units)}`;
  if (w.gustKt) s += `, széllökés ${ktText(w.gustKt, units)}`;
  if (w.varFrom !== undefined && w.varTo !== undefined) s += `, ingadozik ${pad3(w.varFrom)}° és ${pad3(w.varTo)}° között`;
  return s;
}

function visText(m: number): string {
  if (m >= 10000) return '10 km vagy több';
  if (m >= 5000) return `${Math.round(m / 1000)} km`;
  return `${intHu(m)} m`;
}

const altText = (ft: number, units: Units) => (units.alt === 'm' ? `${fmtAlt(ft, 'm')} (${intHu(ft)} ft)` : `${intHu(ft)} ft`);

function cloudText(c: Cloud, units: Units): string {
  if (c.cover === 'VV') return c.baseFt !== undefined ? `az ég nem látható, függőleges látás ${altText(c.baseFt, units)}` : 'az ég nem látható';
  const base = c.baseFt !== undefined ? ` ${altText(c.baseFt, units)} magasan` : '';
  const type = c.type === 'CB' ? ' (zivatarfelhő)' : c.type === 'TCU' ? ' (tornyos gomolyfelhő)' : '';
  return `${COVER_HU[c.cover]}${base}${type}`;
}

const NO_CLOUDS: Record<NonNullable<MetarSummary['noClouds']>, string> = {
  NSC: 'Nincs jelentős felhő',
  NCD: 'Nincs felhő (automata mérés)',
  SKC: 'Derült',
  CLR: 'Derült (automata mérés)',
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const degC = (c: number) => `${intHu(c)} °C`;
const DASH = '—';

/** Az Infó fül összefoglalója: Szél, Látás, Felhőzet, Hőmérséklet, Harmatpont, QNH; hiányzó értéknél gondolatjel. */
export function summaryLines(s: MetarSummary, units: Units): { label: string; value: string }[] {
  const clouds = s.cavok
    ? 'Nincs jelentős felhő (CAVOK)'
    : s.clouds.length
      ? cap(s.clouds.map((c) => cloudText(c, units)).join('; '))
      : s.noClouds
        ? NO_CLOUDS[s.noClouds]
        : DASH;
  return [
    { label: 'Szél', value: s.wind ? windText(s.wind, units) : DASH },
    {
      label: 'Látás',
      value:
        s.visM === undefined
          ? DASH
          : (s.visQualifier === 'less' ? 'kevesebb mint ' : s.visQualifier === 'more' ? 'több mint ' : '') +
            (s.visQualifier === 'more' && s.visM >= 10000 ? '10 km' : visText(s.visM)),
    },
    { label: 'Felhőzet', value: clouds },
    { label: 'Hőmérséklet', value: s.tempC !== undefined ? degC(s.tempC) : DASH },
    { label: 'Harmatpont', value: s.dewC !== undefined ? degC(s.dewC) : DASH },
    { label: 'QNH', value: s.qnhHpa !== undefined ? `${s.qnhHpa} hPa` : DASH },
  ];
}

const DIGITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const spoken = (n: number) => String(n).split('').map((d) => DIGITS[Number(d)]).join(' ');
const DIR_HU: Record<string, string> = { N: 'északi', NE: 'északkeleti', E: 'keleti', SE: 'délkeleti', S: 'déli', SW: 'délnyugati', W: 'nyugati', NW: 'északnyugati' };

function nowText(t: Token, units: Units): string {
  const v = t.value as Record<string, number> | number | undefined;
  switch (t.group) {
    case 'type':
      return (
        {
          METAR: 'Rendszeres időjárás-jelentés.',
          SPECI: 'Rendkívüli jelentés: hirtelen változás miatt adták ki.',
          AUTO: 'Automata állomás készítette, ember nem ellenőrizte.',
          COR: 'Javított jelentés.',
          NIL: 'A jelentés hiányzik.',
        }[t.raw] ?? t.raw
      );
    case 'station':
      return `${t.raw}: a reptér ICAO-kódja.`;
    case 'time': {
      const tm = v as { day: number; hour: number; minute: number };
      const now = new Date();
      const local = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), tm.day, tm.hour, tm.minute));
      const hm = (h: number, m: number) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      return `A hónap ${tm.day}. napján ${hm(tm.hour, tm.minute)} UTC-kor készült, magyar idő szerint ${hm(local.getHours(), local.getMinutes())}-kor.`;
    }
    case 'wind': {
      const w = v as unknown as Wind;
      const dir = w.dirDeg === 'VRB' ? 'variable' : `${pad3(w.dirDeg)} degrees`;
      const from = w.dirDeg === 'VRB' ? '' : ` (${compassOf(w.dirDeg)} felől)`;
      return `${cap(windText(w, units))}${from}. A rádióban: „wind ${dir} ${w.speedKt} ${w.speedKt === 1 ? 'knot' : 'knots'}”.`;
    }
    case 'windVar': {
      const r = v as { from: number; to: number };
      return `A szél iránya ${pad3(r.from)}° és ${pad3(r.to)}° között ingadozik.`;
    }
    case 'vis':
      if (t.raw === 'CAVOK') return 'CAVOK: legalább 10 km látás, nincs felhő 5000 láb alatt, nincs zivatarfelhő és jelentős időjárás.';
      if (typeof v === 'number') return `A látás ${visText(v)}.`;
      return `A legkisebb látás ${intHu((v as { m: number }).m)} m, a ${DIR_HU[(v as unknown as { dir: string }).dir] ?? ''} irányban.`;
    case 'rvr': {
      const m = t.raw.match(/^R(\d{2}[LRC]?)\/([PM]?)(\d{4})(?:V[PM]?\d{4})?(FT)?([UDN])?$/);
      if (!m) return t.raw;
      const pre = m[2] === 'P' ? 'több mint ' : m[2] === 'M' ? 'kevesebb mint ' : '';
      const unit = m[4] ? 'láb' : 'm';
      const tr = m[5] === 'U' ? ', javul' : m[5] === 'D' ? ', romlik' : m[5] === 'N' ? ', nem változik' : '';
      return `A ${m[1]} pályán a pályamenti látás ${pre}${intHu(Number(m[3]))} ${unit}${tr}.`;
    }
    case 'wx':
      return `${cap(wxText(t.raw))}.`;
    case 'cloud':
      if (t.value === undefined) return `${NO_CLOUDS[t.raw as keyof typeof NO_CLOUDS] ?? t.raw}.`;
      return `${cap(cloudText(t.value as Cloud, units))}.`;
    case 'temp': {
      const r = v as { t: number; d?: number };
      const close = r.d !== undefined && r.t - r.d <= 2 ? ' A kettő közel van egymáshoz: köd vagy alacsony felhő valószínű.' : '';
      return `Hőmérséklet ${degC(r.t)}${r.d !== undefined ? `, harmatpont ${degC(r.d)}` : ''}.${close}`;
    }
    case 'qnh':
      return `A légnyomás ${v} hPa. A rádióban: „QNH ${spoken(v as number)}”.`;
    case 'trend': {
      const kw: Record<string, string> = {
        NOSIG: 'A következő két órában nem várható jelentős változás.',
        TEMPO: 'Átmenetileg (rövid időre) ez várható:',
        BECMG: 'Tartósan erre változik:',
      };
      if (kw[t.raw]) return kw[t.raw];
      // Álfejléccel, különben egy négybetűs kód (SHRA, VCTS) reptérkódnak látszana.
      const inner = parseMetar(`XXXX 010000Z ${t.raw}`).tokens[2];
      return inner && inner.group !== 'unknown' ? `Várható: ${nowText(inner, units)}` : `Várható: ${t.raw}`;
    }
    case 'remark':
      return t.raw === 'RMK' ? 'Innentől helyi megjegyzések következnek.' : 'Helyi megjegyzés, nem része a szabványos jelentésnek.';
    default:
      return `„${t.raw}”: ezt a jelölést az app nem ismeri fel.`;
  }
}

/** Egy METAR-darab magyarázata: neve, mit jelent most, és általában hogyan kell olvasni. */
export function explainToken(tok: Token, units: Units): { name: string; now: string; howTo: string } {
  let now: string;
  try {
    now = nowText(tok, units);
  } catch {
    now = tok.raw;
  }
  return { name: GROUP_NAMES[tok.group], now, howTo: HOW_TO[tok.group] };
}

/** A gyakori, ritkábban látott jelölések (a Tanulás lap alján). */
export const COMMON_CODES: { code: string; meaning: string }[] = [
  { code: 'CAVOK', meaning: 'Minden rendben: legalább 10 km látás, nincs felhő 5000 láb alatt, nincs zivatarfelhő' },
  { code: 'AUTO', meaning: 'Automata állomás készítette' },
  { code: 'NOSIG', meaning: 'Két órán belül nem várható jelentős változás' },
  { code: 'TEMPO', meaning: 'Átmenetileg várható' },
  { code: 'BECMG', meaning: 'Tartósan erre változik' },
  { code: '-RA / +RA', meaning: 'Gyenge / erős eső' },
  { code: 'SHRA', meaning: 'Zápor' },
  { code: 'SN', meaning: 'Hó' },
  { code: 'TS', meaning: 'Zivatar' },
  { code: 'BR', meaning: 'Pára (látás 1–5 km)' },
  { code: 'FG', meaning: 'Köd (látás 1 km alatt)' },
  { code: 'FZFG', meaning: 'Fagyos köd' },
  { code: 'CB', meaning: 'Zivatarfelhő (cumulonimbus)' },
  { code: 'TCU', meaning: 'Tornyos gomolyfelhő' },
  { code: 'VV', meaning: 'Függőleges látás: az ég nem látszik' },
  { code: 'NSC / NCD', meaning: 'Nincs jelentős felhő / nincs felhő (automata)' },
  { code: 'R04/0400N', meaning: 'Pályamenti látás: a 04-es pályán 400 m, nem változik' },
];
