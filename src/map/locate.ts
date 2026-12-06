type Pos = { coords: { latitude: number; longitude: number } };
export type LocationApi = { last: () => Promise<Pos | null>; current: () => Promise<Pos> };

/** Pozíció lekérése időkorláttal, hogy a gomb ne pörögjön végtelenül GPS-jel nélkül. */
export async function getPositionWithTimeout(api: LocationApi, timeoutMs: number): Promise<{ lat: number; lon: number }> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_res, rej) => {
    timer = setTimeout(() => rej(new Error('timeout')), timeoutMs);
  });
  try {
    const pos = await Promise.race([(async () => (await api.last()) ?? (await api.current()))(), timeout]);
    return { lat: pos.coords.latitude, lon: pos.coords.longitude };
  } finally {
    clearTimeout(timer);
  }
}
