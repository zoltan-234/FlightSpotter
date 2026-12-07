export type StreamModeId = 'https' | 'http' | 'dist';
export type StreamMode = { id: StreamModeId; uri: (mount: string) => string };

/** Csatlakozási módok sorrendben (TECHNIKAI_LEIRAS 2.2, az app saját azonosítójával). */
// A telefonos próba szerint az app saját azonosítójával a d.liveatc.net elosztó szól,
// a közvetlen https/http cím csak pufferel; ezért az elosztó az első. Https-en kérjük,
// mert a kiadott (release) APK titkosítatlan http-kapcsolatot nem enged.
export const STREAM_MODES: StreamMode[] = [
  { id: 'dist', uri: (m) => `https://d.liveatc.net/${m}` },
  { id: 'https', uri: (m) => `https://s1-bos.liveatc.net/${m}` },
  { id: 'http', uri: (m) => `http://s1-bos.liveatc.net/${m}` },
];

export const RADIO_HEADERS: Record<string, string> = { 'User-Agent': 'FlightSpotter/0.1' };

/** A csatornánként elmentett, legutóbb működő mód kerül előre. */
export function modeOrder(saved?: StreamModeId): StreamModeId[] {
  const all = STREAM_MODES.map((m) => m.id);
  return saved && all.includes(saved) ? [saved, ...all.filter((id) => id !== saved)] : all;
}
