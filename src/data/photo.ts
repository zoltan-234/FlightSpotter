import { createCachedJson } from './cachedFetch';

export type Photo = { url: string; photographer: string; link: string };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null;
const str = (v: unknown) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined);

const HOME = 'https://www.planespotters.net/';
const https = (v: unknown) => {
  const s = str(v);
  return s && /^https:\/\//i.test(s) ? s : undefined;
};
/** Csak a planespotters saját oldalára mutató https-link nyitható meg (külső válasz: más séma vagy oldal nem). */
const safeLink = (v: unknown) => {
  const s = https(v);
  return s && /^https:\/\/([a-z0-9-]+\.)*planespotters\.net(\/|$)/i.test(s) ? s : HOME;
};

/** planespotters.net válasz → az első fotó. Megbízhatatlan bemenet: csak https kép és planespotters-link. */
export function parsePhoto(json: unknown): Photo | null {
  if (!isObj(json) || !Array.isArray(json.photos) || !isObj(json.photos[0])) return null;
  const p = json.photos[0];
  const url = (isObj(p.thumbnail_large) && https(p.thumbnail_large.src)) || (isObj(p.thumbnail) && https(p.thumbnail.src));
  const photographer = str(p.photographer);
  return url && photographer && str(p.link) ? { url, photographer, link: safeLink(p.link) } : null;
}

/** A szolgáltatás elérhetőséget kér a User-Agentben; elérhetőség nélkül nincs fotó. */
export function createPhotoClient(deps: {
  fetchFn: (url: string, init?: RequestInit) => Promise<Response>;
  contact: string | null;
}) {
  const contact = deps.contact?.trim() || null;
  const c = contact
    ? createCachedJson({
        fetchFn: deps.fetchFn,
        parse: parsePhoto,
        headers: { 'User-Agent': `FlightSpotter/0.1 (+mailto:${contact})` },
      })
    : null;
  return {
    getPhoto: (hex: string): Promise<Photo | null> =>
      c ? c.get(hex.toLowerCase(), `https://api.planespotters.net/pub/photos/hex/${encodeURIComponent(hex.toLowerCase())}`) : Promise.resolve(null),
  };
}
