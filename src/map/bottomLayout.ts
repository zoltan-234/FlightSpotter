/** A képernyő alja: mi látszik ott (gép-adatlap, reptér panel, rádió), és mennyi helyet foglal. */
export function bottomLayout(p: {
  sheet: 'none' | 'open' | 'peek';
  sheetVisible: number;
  /** A reptér panel állása (`peek`: csíkká csukva). */
  airport: 'none' | 'peek' | 'open';
  panelVisible: number;
  dockCollapsed: boolean;
  dockBase: number;
  dockMini: number;
  dockH: number;
  gap: number;
}) {
  // A csíkká csukott gép-adatlap vagy reptér panel fölött is legyen rádió, mert alatta nincs mivel elindítani.
  const airportPeek = p.sheet === 'none' && p.airport === 'peek';
  const dockShown = p.sheet === 'peek' || (p.sheet === 'none' && p.airport !== 'open');
  const dockBottom = p.sheet === 'peek' ? p.sheetVisible + p.gap : airportPeek ? p.panelVisible + p.gap : p.dockBase;
  const dockTop = dockBottom + (p.dockCollapsed ? p.dockMini : p.dockH);
  const bottomUsed = dockShown ? dockTop : p.sheet !== 'none' ? p.sheetVisible : p.panelVisible;
  return { dockShown, dockBottom, bottomUsed };
}
