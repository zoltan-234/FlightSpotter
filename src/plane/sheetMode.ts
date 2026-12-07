/** A gépadatlap állapota: nyitott lap vagy alsó csík, és a kamera követése. */
export type SheetMode = { view: 'open' | 'peek'; follow: 'off' | 'on' | 'paused' };
export type SheetEvent =
  | 'select'
  | 'follow'
  | 'followEnd'
  | 'peekTap'
  | 'dragDown'
  | 'mapTap'
  | 'userPan'
  /** Helymeghatározó vagy iránytű gomb: a kamera máshová megy, a követés szünetel. */
  | 'cameraButton'
  | 'backToPlane'
  /** A kiválasztott gép eltűnt: nyitott lap (látszik a „Nincs friss adat”), követés nélkül. */
  | 'planeLost';

export const OPEN_MODE: SheetMode = { view: 'open', follow: 'off' };

/**
 * A következő állapot egy eseményre. 'close': a lapot be kell zárni; 'none': az eseményt nem a lap kezeli
 * (térképre koppintás zárt lapnál – pl. a reptérpanel csukódik).
 */
export function nextSheetMode(m: SheetMode, e: SheetEvent, sheetOpen: boolean): SheetMode | 'close' | 'none' {
  const following = m.follow !== 'off';
  switch (e) {
    case 'select':
      return OPEN_MODE;
    case 'follow':
      return { view: 'peek', follow: 'on' };
    case 'followEnd':
      return OPEN_MODE;
    case 'peekTap':
      return { ...m, view: 'open' };
    case 'dragDown':
      // Lehúzva a lap csíkká csukódik (a gép kijelölve marad), hogy szabadon lehessen nézelődni a térképen.
      return { ...m, view: 'peek' };
    case 'mapTap':
      if (!sheetOpen) return 'none';
      // Követés közben a véletlen koppintás ne vigye el a követést.
      return following ? m : 'close';
    case 'userPan':
    case 'cameraButton':
      return m.follow === 'on' ? { ...m, follow: 'paused' } : m;
    case 'planeLost':
      return OPEN_MODE;
    case 'backToPlane':
      return m.follow === 'paused' ? { ...m, follow: 'on' } : m;
  }
}

/**
 * Kell-e a kamerát a géphez igazítani az állapotváltás után: követés nélkül, ha a lap mérete változott.
 * Kivétel: kézi elhúzás után (szünetelő követés) a „Követés vége” nem viszi vissza a térképet a géphez.
 */
export function refocusAfter(prev: SheetMode, next: SheetMode, e: SheetEvent): boolean {
  if (e === 'followEnd' && prev.follow === 'paused') return false;
  return next.follow === 'off' && next.view !== prev.view;
}

/** Kiválasztáskor a lap állapota: 3D-ben azonnal követ (a kamera a lebegő gépre áll és vele mozog). */
export const selectMode = (mode3d: boolean): SheetMode => (mode3d ? { view: 'open', follow: 'on' } : OPEN_MODE);

/** Követés közben egy másik gép kiválasztása leállítja a követést: erre rá kell kérdezni. */
export const needsSwitchConfirm = (m: SheetMode, currentHex: string | null, nextHex: string): boolean =>
  m.follow !== 'off' && currentHex !== null && currentHex !== nextHex;
