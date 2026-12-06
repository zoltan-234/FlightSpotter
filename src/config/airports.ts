export type Channel = { id: string; name: string; freq: string; mount: string };

/** A reptér típusa a világ-adatbázisban (OurAirports). */
export type AirportKind = 'large' | 'medium' | 'small' | 'heliport';

export type Airport = {
  icao: string;
  name: string;
  lat: number;
  lon: number;
  /** IATA-kód, ha van (a listákban és az útvonalaknál). */
  iata?: string;
  size: 'large' | 'small';
  /** A világlistában megadott típus (az ikon és a látszó nagyítás ebből jön). */
  kind?: AirportKind;
  /** LiveATC-csatornák; ahol nincs élő rádió, üres. */
  channels: Channel[];
};

export const DEFAULT_AIRPORT: Airport = {
  icao: 'LHBP',
  name: 'Budapest Liszt Ferenc',
  iata: 'BUD',
  lat: 47.4369,
  lon: 19.2556,
  size: 'large',
  channels: [
    { id: 'app', name: 'Approach', freq: '122.980', mount: 'lhbp_app_122980' },
    { id: 'twr', name: 'Tower', freq: '118.715', mount: 'lhbp_twr_118715' },
    { id: 'gnd', name: 'Ground', freq: '121.905', mount: 'lhbp_gnd' },
  ],
};

/** Magyarország és a szomszédos országok repterei (koordináták: OurAirports). */
export const AIRPORTS: Airport[] = [
  DEFAULT_AIRPORT,
  { icao: 'LHDC', name: 'Debrecen', lat: 47.4895, lon: 21.6163, size: 'large', iata: 'DEB', channels: [] },
  { icao: 'LHPP', name: 'Pécs-Pogány', lat: 45.9889, lon: 18.242, size: 'large', iata: 'PEV', channels: [] },
  { icao: 'LHSM', name: 'Hévíz–Balaton', lat: 46.6864, lon: 17.1591, size: 'large', iata: 'SOB', channels: [] },
  { icao: 'LHPR', name: 'Győr-Pér', lat: 47.6284, lon: 17.8047, size: 'large', channels: [] },
  { icao: 'LOWW', name: 'Bécs-Schwechat', lat: 48.1103, lon: 16.5697, size: 'large', iata: 'VIE', channels: [] },
  { icao: 'LOWG', name: 'Graz', lat: 46.9911, lon: 15.4396, size: 'large', iata: 'GRZ', channels: [] },
  { icao: 'LOWL', name: 'Linz', lat: 48.2354, lon: 14.1881, size: 'large', iata: 'LNZ', channels: [] },
  { icao: 'LZIB', name: 'Pozsony', lat: 48.1702, lon: 17.2127, size: 'large', iata: 'BTS', channels: [] },
  { icao: 'LZKZ', name: 'Kassa', lat: 48.6631, lon: 21.2411, size: 'large', iata: 'KSC', channels: [] },
  { icao: 'LZTT', name: 'Poprád', lat: 49.071, lon: 20.2414, size: 'large', iata: 'TAT', channels: [] },
  { icao: 'LROD', name: 'Nagyvárad', lat: 47.0253, lon: 21.9025, size: 'large', iata: 'OMR', channels: [] },
  { icao: 'LRSM', name: 'Szatmárnémeti', lat: 47.7033, lon: 22.8857, size: 'large', iata: 'SUJ', channels: [] },
  { icao: 'LRCL', name: 'Kolozsvár', lat: 46.786, lon: 23.6857, size: 'large', iata: 'CLJ', channels: [] },
  { icao: 'LRTR', name: 'Temesvár', lat: 45.8099, lon: 21.3379, size: 'large', iata: 'TSR', channels: [] },
  { icao: 'LRBM', name: 'Nagybánya', lat: 47.6584, lon: 23.4644, size: 'large', iata: 'BAY', channels: [] },
  { icao: 'LYBE', name: 'Belgrád', lat: 44.8184, lon: 20.3091, size: 'large', iata: 'BEG', channels: [] },
  { icao: 'LDZA', name: 'Zágráb', lat: 45.7429, lon: 16.0688, size: 'large', iata: 'ZAG', channels: [] },
  { icao: 'LDOS', name: 'Eszék', lat: 45.4624, lon: 18.8113, size: 'large', iata: 'OSI', channels: [] },
  { icao: 'LJLJ', name: 'Ljubljana', lat: 46.2237, lon: 14.4576, size: 'large', iata: 'LJU', channels: [] },
  { icao: 'LJMB', name: 'Maribor', lat: 46.4799, lon: 15.6861, size: 'large', iata: 'MBX', channels: [] },
  { icao: 'LHBS', name: 'Budaörs', lat: 47.4511, lon: 18.9806, size: 'small', channels: [] },
  { icao: 'LHTL', name: 'Tököl', lat: 47.3453, lon: 18.9808, size: 'small', channels: [] },
  { icao: 'LHNY', name: 'Nyíregyháza', lat: 47.9839, lon: 21.6923, size: 'small', channels: [] },
  { icao: 'LHKV', name: 'Kaposvár', lat: 46.3864, lon: 17.7335, size: 'small', channels: [] },
  { icao: 'LHFM', name: 'Fertőszentmiklós', lat: 47.5828, lon: 16.8454, size: 'small', channels: [] },
  { icao: 'LHSK', name: 'Siófok-Kiliti', lat: 46.8569, lon: 18.0958, size: 'small', channels: [] },
  { icao: 'LHBC', name: 'Békéscsaba', lat: 46.6771, lon: 21.1612, size: 'small', channels: [] },
  { icao: 'LHUD', name: 'Szeged', lat: 46.2451, lon: 20.0922, size: 'small', channels: [] },
  { icao: 'LHKE', name: 'Kecskemét (katonai)', lat: 46.9175, lon: 19.7492, size: 'small', channels: [] },
  { icao: 'LHFH', name: 'Farkashegy', lat: 47.4862, lon: 18.9153, size: 'small', channels: [] },
  { icao: 'LHJK', name: 'Jakabszállás', lat: 46.7479, lon: 19.6048, size: 'small', channels: [] },
  { icao: 'LHPA', name: 'Pápa (katonai)', lat: 47.3636, lon: 17.5008, size: 'small', channels: [] },
  { icao: 'LHSA', name: 'Szentkirályszabadja', lat: 47.0779, lon: 17.9684, size: 'small', channels: [] },
];

const BY_ICAO = new Map(AIRPORTS.map((a) => [a.icao, a]));

export function findAirport(icao: string): Airport | undefined {
  return BY_ICAO.get(icao.toUpperCase());
}
