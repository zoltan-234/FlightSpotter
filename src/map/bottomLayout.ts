/** A képernyő alja: mi látszik ott (gép-adatlap, reptér panel, rádió), és mennyi helyet foglal. */
export function bottomLayout(p: {
  sheet: 'none' | 'open' | 'peek';
  sheetVisible: number;
  airport: boolean;
  panelVisible: number;
  dockCollapsed: boolean;
  dockBase: number;
  dockMini: number;
  dockH: number;
  gap: number;
}) {
  // A csíkká csukott adatlap fölött is legyen rádió, mert alatta nincs mivel elindítani.
  const dockShown = p.sheet === 'peek' || (p.sheet === 'none' && !p.airport);
  const dockBottom = p.sheet === 'peek' ? p.sheetVisible + p.gap : p.dockBase;
  const dockTop = dockBottom + (p.dockCollapsed ? p.dockMini : p.dockH);
  const bottomUsed = dockShown ? dockTop : p.sheet !== 'none' ? p.sheetVisible : p.panelVisible;
  return { dockShown, dockBottom, bottomUsed };
}
