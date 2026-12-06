/** WMO időjárás-kódok (Open-Meteo `weather_code`) → magyar leírás és egyszerű ikon. */
const TABLE: Record<number, [text: string, day: string, night?: string]> = {
  0: ['Derült', '☀️', '🌙'],
  1: ['Többnyire derült', '🌤️', '🌙'],
  2: ['Részben felhős', '⛅', '☁️'],
  3: ['Borult', '☁️'],
  45: ['Köd', '🌫️'],
  48: ['Zúzmarás köd', '🌫️'],
  51: ['Gyenge szitálás', '🌦️', '🌧️'],
  53: ['Szitálás', '🌦️', '🌧️'],
  55: ['Erős szitálás', '🌧️'],
  56: ['Ónos szitálás', '🌧️'],
  57: ['Erős ónos szitálás', '🌧️'],
  61: ['Gyenge eső', '🌦️', '🌧️'],
  63: ['Eső', '🌧️'],
  65: ['Erős eső', '🌧️'],
  66: ['Ónos eső', '🌧️'],
  67: ['Erős ónos eső', '🌧️'],
  71: ['Gyenge havazás', '🌨️'],
  73: ['Havazás', '🌨️'],
  75: ['Erős havazás', '❄️'],
  77: ['Hószemcse', '🌨️'],
  80: ['Gyenge zápor', '🌦️', '🌧️'],
  81: ['Zápor', '🌧️'],
  82: ['Heves zápor', '🌧️'],
  85: ['Hózápor', '🌨️'],
  86: ['Erős hózápor', '❄️'],
  95: ['Zivatar', '⛈️'],
  96: ['Zivatar jégesővel', '⛈️'],
  99: ['Erős zivatar jégesővel', '⛈️'],
};

export function wmoInfo(code: number | null, isDay: boolean): { text: string; icon: string } {
  const row = code === null ? undefined : TABLE[code];
  if (!row) return { text: '–', icon: '·' };
  const [text, day, night] = row;
  return { text, icon: isDay ? day : (night ?? day) };
}

const POINTS = ['É', 'ÉK', 'K', 'DK', 'D', 'DNy', 'Ny', 'ÉNy'];

/** Szélirány fokban (ahonnan fúj) → nyolc égtáj egyike. */
export function compass8(deg: number | null): string | null {
  if (deg === null || !Number.isFinite(deg)) return null;
  const norm = ((deg % 360) + 360) % 360;
  return POINTS[Math.floor((norm + 22.5) / 45) % 8];
}
