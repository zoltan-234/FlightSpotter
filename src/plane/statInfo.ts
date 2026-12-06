/** Rövidítés-feloldás és érthető magyarázat az adatkártyák ⓘ gombjához. */
export const STAT_INFO: Record<string, { title: string; text: string }> = {
  ALT: {
    title: 'ALT – Altitude (magasság)',
    text: 'A gép légnyomás alapján mért magassága, lábban (1 láb = 30,48 cm). A légiforgalomban mindenhol lábban adják meg; a 10 000 láb kb. 3 km.',
  },
  'V/S': {
    title: 'V/S – Vertical Speed (függőleges sebesség)',
    text: 'Milyen gyorsan emelkedik (+) vagy süllyed (−) a gép, láb per percben. Leszálláshoz közeledve általában 600–900 láb/perc süllyedés a megszokott.',
  },
  'SEL ALT': {
    title: 'SEL ALT – Selected Altitude (beállított magasság)',
    text: 'Az a magasság, amelyet a pilóták a robotpilótán beállítottak, és amelyre a gép éppen emelkedik vagy süllyed. Általában a légiforgalmi irányító engedélye szerint.',
  },
  'SEL HDG': {
    title: 'SEL HDG – Selected Heading (beállított irány)',
    text: 'A robotpilótán beállított irány fokban. Ha a gép éppen fordul, ez mutatja, merre fog állni a fordulás végén.',
  },
  GS: {
    title: 'GS – Ground Speed (földi sebesség)',
    text: 'A gép sebessége a földhöz képest, csomóban (1 csomó = 1,852 km/h). Hátszélben nagyobb, szembeszélben kisebb, mint amilyen gyorsan a gép a levegőben halad.',
  },
  TAS: {
    title: 'TAS – True Airspeed (valós légsebesség)',
    text: 'Milyen gyorsan halad a gép a körülötte lévő levegőhöz képest. Nagy magasságban a ritka levegő miatt jóval nagyobb, mint a műszer által jelzett sebesség.',
  },
  IAS: {
    title: 'IAS – Indicated Airspeed (jelzett légsebesség)',
    text: 'A gép sebességmérőjén látható érték. A pilóták ezt figyelik, mert ez mutatja, mennyi levegő áramlik a szárnyakon, vagyis mennyire tartja a levegő a gépet.',
  },
  MACH: {
    title: 'MACH – Mach-szám',
    text: 'A gép sebessége a hangsebességhez viszonyítva. Az M0.78 azt jelenti, hogy a gép a hangsebesség 78%-ával halad; az utasszállítók utazómagasságban jellemzően M0.76–0.85 között repülnek.',
  },
  TRK: {
    title: 'TRK – Track (haladási irány)',
    text: 'Az az irány fokban, amerre a gép a föld felett ténylegesen halad (0° = észak, 90° = kelet). Oldalszélben eltérhet attól, amerre a gép orra néz.',
  },
  WIND: {
    title: 'WIND – szél a gép magasságában',
    text: 'A gép által mért szél: ahonnan fúj (fokban) és milyen erős (csomóban). Nagy magasságban gyakran 100 km/h fölötti, ez az úgynevezett futóáramlás.',
  },
  OAT: {
    title: 'OAT – Outside Air Temperature (külső hőmérséklet)',
    text: 'A levegő hőmérséklete a gép körül. Utazómagasságban általában −40 és −60 °C között van.',
  },
  SQK: {
    title: 'SQK – Squawk (transzponderkód)',
    text: 'Négyjegyű kód, amelyet a gép a radarnak küld, hogy az irányító azonosítsa. Különleges kódok: 7500 – jogellenes beavatkozás, 7600 – rádióhiba, 7700 – vészhelyzet.',
  },
  AGE: {
    title: 'AGE – az utolsó jel kora',
    text: 'Hány másodperce érkezett az utolsó adat a géptől. Ha nagy, a gép valószínűleg kiért a vevőállomások hatótávolságából, és a térképen becsült helyen látszik.',
  },
};
