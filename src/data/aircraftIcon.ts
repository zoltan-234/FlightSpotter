export type IconKey =
  | 'cessna' | 'glider' | 'turboprop' | 'bizjet' | 'regional'
  | 'b737' | 'a320' | 'b777' | 'b747' | 'a380' | 'heli';

/** ICAO típuskód → ikon. Bővíthető adat. */
const BY_TYPE: Record<string, IconKey> = {
  A19N: 'a320', A20N: 'a320', A21N: 'a320', A318: 'a320', A319: 'a320', A320: 'a320', A321: 'a320',
  B737: 'b737', B738: 'b737', B739: 'b737', B37M: 'b737', B38M: 'b737', B39M: 'b737', B752: 'b737', B753: 'b737',
  B772: 'b777', B77L: 'b777', B77W: 'b777', B788: 'b777', B789: 'b777', B78X: 'b777',
  A332: 'b777', A333: 'b777', A339: 'b777', A359: 'b777', A35K: 'b777', B763: 'b777', B764: 'b777',
  B744: 'b747', B748: 'b747', A343: 'b747', A346: 'b747',
  A388: 'a380',
  AT72: 'turboprop', AT75: 'turboprop', AT76: 'turboprop', DH8D: 'turboprop', DH8C: 'turboprop', SF34: 'turboprop',
  E170: 'regional', E175: 'regional', E190: 'regional', E195: 'regional', E290: 'regional', E295: 'regional',
  CRJ7: 'regional', CRJ9: 'regional', CRJX: 'regional', BCS1: 'regional', BCS3: 'regional',
  C56X: 'bizjet', C68A: 'bizjet', C680: 'bizjet', GLEX: 'bizjet', GL5T: 'bizjet', LJ45: 'bizjet', LJ75: 'bizjet',
  CL35: 'bizjet', CL60: 'bizjet', F2TH: 'bizjet', FA7X: 'bizjet', E55P: 'bizjet', PC24: 'bizjet',
  C152: 'cessna', C172: 'cessna', C182: 'cessna', P28A: 'cessna', PA34: 'cessna', DA40: 'cessna', DA42: 'cessna',
};

/** ADS-B kategória → ikon, ha a típus ismeretlen. */
const BY_CATEGORY: Record<string, IconKey> = {
  A1: 'cessna', A2: 'regional', A3: 'a320', A5: 'b777', A7: 'heli', B1: 'glider',
};

export function iconFor(type?: string, category?: string): IconKey {
  return (type && BY_TYPE[type.toUpperCase()]) || (category && BY_CATEGORY[category.toUpperCase()]) || 'a320';
}

/** Ikonméret dp-ben (a képernyőterv szerint). */
export const ICON_SIZE_DP: Record<IconKey, number> = {
  cessna: 22, glider: 26, turboprop: 26, regional: 26, bizjet: 24,
  b737: 28, a320: 28, b777: 34, b747: 36, a380: 38, heli: 24,
};
