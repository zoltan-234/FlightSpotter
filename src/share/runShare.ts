// A Megosztás gomb folyamata: térképkép → kártya → fotóvárás → kép → megosztó menü.
// A külső lépéseket a hívó adja (MapScreen), így ez tesztelhető, és minden lépésnek van időkorlátja.

export const MAP_TIMEOUT_MS = 4000;
export const PHOTO_TIMEOUT_MS = 5000;
/** A kártya megjelenése és a képkészítés határideje; utána hibaüzenet, és a gomb újra használható. */
export const STEP_TIMEOUT_MS = 5000;
export const SHARE_ERROR = 'Nem sikerült a kártya – próbáld újra';

export type ShareDeps = {
  /** A térkép-pillanatkép fájl-uri-ja. */
  snapMap(): Promise<string | null>;
  /** A kártya megjelenik a képernyőn kívül (a térképképpel vagy anélkül). */
  showCard(mapUri: string | null): Promise<void>;
  /** A kártya fotója betöltődött (vagy nincs fotó / hibás). */
  waitPhoto(): Promise<void>;
  /** A kártya PNG-fájlként. */
  capture(): Promise<string>;
  share(uri: string): Promise<void>;
  hideCard(): void;
  onError(msg: string): void;
};

function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(fallback), ms);
    p.then(
      (v) => (clearTimeout(t), resolve(v)),
      () => (clearTimeout(t), resolve(fallback)),
    );
  });
}

function orFail<T>(p: Promise<T>, ms: number): Promise<T> {
  return withTimeout(
    p.then((v) => ({ v })),
    ms,
    null,
  ).then((r) => {
    if (!r) throw new Error('időtúllépés');
    return r.v;
  });
}

export function createSharer(d: ShareDeps) {
  let running = false;
  return {
    busy: () => running,
    async run() {
      if (running) return;
      running = true;
      try {
        const mapUri = await withTimeout(d.snapMap(), MAP_TIMEOUT_MS, null);
        await orFail(d.showCard(mapUri), STEP_TIMEOUT_MS);
        await withTimeout(d.waitPhoto(), PHOTO_TIMEOUT_MS, undefined);
        const uri = await orFail(d.capture(), STEP_TIMEOUT_MS);
        await d.share(uri);
      } catch {
        d.onError(SHARE_ERROR);
      } finally {
        d.hideCard();
        running = false;
      }
    },
  };
}
