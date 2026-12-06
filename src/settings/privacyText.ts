/** Az „Adatvédelem és felhasználás” szövege: a Beállítások és a varázsló üdvözlése is innen veszi. */
export const PRIVACY_TITLE = 'Adatvédelem és felhasználás';

export const PRIVACY_BLOCKS: { title: string; body: string[] }[] = [
  {
    title: 'Nincs szerver, nincs fiók',
    body: [
      'A FlightSpotter semmilyen adatot nem küld saját szerverre, mert nincs is ilyen. A kulcsaid, az e-mail-címed és a beállításaid csak ezen a telefonon tárolódnak, és az app törlésével eltűnnek.',
    ],
  },
  {
    title: 'Kinek megy adat?',
    body: [
      'Az app közvetlenül a telefonról kér adatot a szolgáltatóktól:',
      '• adsb.lol, adsb.fi: gépek (a térkép környékének koordinátái)',
      '• AeroDataBox: menetrend (a kulcsoddal)',
      '• AirLabs: útvonalak (a kulcsoddal)',
      '• planespotters.net: gépfotók (az e-mail-címed a kérés fejlécében)',
      '• aviationweather.gov: reptéri időjárás (METAR)',
      '• Open-Meteo: időjárás (a hely koordinátái vagy a keresett név)',
      '• RainViewer: csapadékradar (csak térképcsempék)',
      '• OpenFreeMap: térkép',
      '• LiveATC: rádió',
    ],
  },
  {
    title: 'Felhasználás',
    body: [
      'Az app használatával elfogadod, hogy saját, magáncélú felhasználásra és saját döntésed alapján használod. A rádióadást a LiveATC.net szolgáltatja, az app csak lejátssza a telefonodon. A LiveATC-adások használatára a LiveATC saját feltételei vonatkoznak, ezek betartása a te felelősséged.',
    ],
  },
];

export const WELCOME_CONSENT =
  'A továbblépéssel elfogadod, hogy az appot saját, magáncélra használod. Részletek: Beállítások → Adatvédelem és felhasználás.';
