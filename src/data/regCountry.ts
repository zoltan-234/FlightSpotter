/** Lajstromjel-előtag → ország. Bővíthető adat. */
const PREFIX: Record<string, string> = {
  'HA-': 'Magyarország', '9H-': 'Málta', 'D-': 'Németország', 'G-': 'Egyesült Királyság', 'F-': 'Franciaország',
  'EI-': 'Írország', 'OE-': 'Ausztria', 'OM-': 'Szlovákia', 'OK-': 'Csehország', 'SP-': 'Lengyelország',
  'YR-': 'Románia', 'S5-': 'Szlovénia', '9A-': 'Horvátország', 'YU-': 'Szerbia', 'UR-': 'Ukrajna',
  'I-': 'Olaszország', 'EC-': 'Spanyolország', 'PH-': 'Hollandia', 'OO-': 'Belgium', 'HB-': 'Svájc',
  'TC-': 'Törökország', 'A6-': 'Egyesült Arab Emírségek', 'A7-': 'Katar', 'LZ-': 'Bulgária', 'SX-': 'Görögország',
  'LX-': 'Luxemburg', 'OY-': 'Dánia', 'SE-': 'Svédország', 'LN-': 'Norvégia', 'OH-': 'Finnország', 'CS-': 'Portugália',
};

export function countryFromReg(reg?: string): string | undefined {
  if (!reg) return undefined;
  const r = reg.toUpperCase();
  if (/^N[0-9]/.test(r)) return 'Egyesült Államok';
  const dash = r.indexOf('-');
  return dash > 0 ? PREFIX[r.slice(0, dash + 1)] : undefined;
}
