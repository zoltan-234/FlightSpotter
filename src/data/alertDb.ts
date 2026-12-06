/** Katonai, kormányzati, rendőrségi és légimentő gépek példatára (plane-alert-db, ODbL 1.0; tools/build-alert-db.py). */
export type AlertGroup = 'mil' | 'gov' | 'pol' | 'amb';
export type AlertInfo = { group: AlertGroup; operator?: string; type?: string; tag?: string };

export const ALERT_GROUP_HU: Record<AlertGroup, string> = {
  mil: 'Katonai',
  gov: 'Kormányzati',
  pol: 'Rendőrség',
  amb: 'Légimentő',
};

const GROUPS: Record<string, AlertGroup> = { M: 'mil', G: 'gov', P: 'pol', A: 'amb' };
const HEX = /^[0-9a-f]{6}$/;
const str = (v: unknown) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined);

/** A generált fájl ({v:1, rows:[[hex, üzemeltető, típus, csoport, címke]]}) → hex szerinti tábla. Megbízhatatlan bemenet. */
export function parseAlertDb(json: unknown): Map<string, AlertInfo> {
  const out = new Map<string, AlertInfo>();
  const rows = typeof json === 'object' && json !== null ? (json as { rows?: unknown }).rows : undefined;
  if (!Array.isArray(rows)) return out;
  for (const r of rows) {
    if (!Array.isArray(r)) continue;
    const hex = typeof r[0] === 'string' ? r[0].trim().toLowerCase() : '';
    const group = typeof r[3] === 'string' ? GROUPS[r[3]] : undefined;
    if (!HEX.test(hex) || !group) continue;
    const info: AlertInfo = { group };
    const operator = str(r[1]);
    const type = str(r[2]);
    const tag = str(r[4]);
    if (operator) info.operator = operator;
    if (type) info.type = type;
    if (tag) info.tag = tag;
    out.set(hex, info);
  }
  return out;
}

let table: Map<string, AlertInfo> | null = null;

/** Keresés a beépített példatárban (első híváskor tölti be). */
export function alertInfo(hex: string): AlertInfo | undefined {
  if (!table) table = parseAlertDb(require('../../assets/data/alert-db.json'));
  return table.get(hex.toLowerCase());
}
