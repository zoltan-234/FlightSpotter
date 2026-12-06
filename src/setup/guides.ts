import type { Service } from './verify';

export type Guide = { title: string; purpose: string; steps: string[]; url: string; openLabel: string };

// A lépések a valódi oldalak alapján (2026-12-06): a gombfeliratok angolul, ahogy az oldalon állnak.
export const GUIDES: Record<Service, Guide> = {
  aerodatabox: {
    title: 'AeroDataBox',
    purpose: 'A reptér menetrendjéhez kell: érkező és induló járatok, és a gépek útvonala a menetrendből.',
    steps: [
      'Nyisd meg az AeroDataBox oldalát a RapidAPI-n, és regisztrálj a „Sign Up” gombbal (Google-fiókkal is megy).',
      'A „Basic” csomagnál ($0.00, ingyenes) koppints a „Start Free Plan” gombra.',
      'Nyisd meg az „Endpoints” fület: a kódmintában az „X-RapidAPI-Key” melletti hosszú betű-szám sor a kulcsod. Másold ki az egészet.',
      'Illeszd be lent, és koppints a „Kulcs ellenőrzése” gombra.',
    ],
    url: 'https://rapidapi.com/aedbx-aedbx/api/aerodatabox/pricing',
    openLabel: 'RapidAPI megnyitása',
  },
  airlabs: {
    title: 'AirLabs',
    purpose: 'A gépek útvonalához kell (honnan hová repül), ha a menetrendben nincs benne.',
    steps: [
      'Nyisd meg az AirLabs regisztrációs oldalát. Az ingyenes („free $0/month”) csomag elég.',
      'Töltsd ki: „Company Name” a saját neved, „Your activity” legyen „Personal”, a „Description” mezőbe írd: „Personal flight tracking app”. A „Website or App URL” mezőbe bármilyen saját oldal címe mehet.',
      'Erősítsd meg az e-mailben kapott linket, lépj be, és a fiókod oldalán másold ki az „API Key” értékét.',
      'Illeszd be lent, és koppints a „Kulcs ellenőrzése” gombra.',
    ],
    url: 'https://airlabs.co/signup',
    openLabel: 'AirLabs megnyitása',
  },
};

export const EMAIL_REASON =
  'A gépfotókat a planespotters.net adja. Elvárja, hogy a kérések mellett legyen egy elérhetőség, ezért a címed a kérés fejlécébe kerül. A gép adatlapján lévő fotóhoz kell. Csak a planespotters kapja meg, máshová nem megy.';
