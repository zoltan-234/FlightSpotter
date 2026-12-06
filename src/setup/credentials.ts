/** Az első indításkor beállított kulcsok és e-mail. Csak a telefonon tárolódnak, az APK-ban nincsenek. */
export type Credentials = { aerodataboxKey: string; airlabsKey: string; photoEmail: string };

export const EMPTY_CREDENTIALS: Credentials = { aerodataboxKey: '', airlabsKey: '', photoEmail: '' };
export const CREDENTIALS_KEY = 'setup.credentials';

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** A tárolt érték megbízhatatlan: ami nem szöveg, az üresnek számít. */
export function parseCredentials(v: unknown): Credentials {
  if (typeof v !== 'object' || v === null) return EMPTY_CREDENTIALS;
  const o = v as Record<string, unknown>;
  return { aerodataboxKey: str(o.aerodataboxKey), airlabsKey: str(o.airlabsKey), photoEmail: str(o.photoEmail) };
}

export const isValidEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

export const isSetupComplete = (c: Credentials) =>
  c.aerodataboxKey.trim() !== '' && c.airlabsKey.trim() !== '' && isValidEmail(c.photoEmail);

export function maskKey(k: string): string {
  if (!k) return 'Nincs megadva';
  return k.length < 4 ? '••••' : `••••${k.slice(-4)}`;
}
