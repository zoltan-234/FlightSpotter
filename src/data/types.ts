export type RawPlane = {
  hex: string;
  callsign?: string;
  reg?: string;
  type?: string;
  category?: string;
  lat: number;
  lon: number;
  altFt?: number;
  onGround: boolean;
  gsKt?: number;
  track?: number;
  vrateFpm?: number;
  squawk?: string;
  dbMil: boolean;
  seenPosS: number;
  /** A típus teljes neve (pl. „AIRBUS A-321neo”). */
  desc?: string;
  iasKt?: number;
  tasKt?: number;
  mach?: number;
  /** Robotpilóta célmagasság (láb). */
  navAltFt?: number;
  navHeading?: number;
  windDir?: number;
  windKt?: number;
  oatC?: number;
  /** Hány mp-e jött bármilyen jel a géptől. */
  seenS?: number;
};

export type Plane = RawPlane & {
  /** A pozíció valódi időpontja (ms). */
  tFixMs: number;
  /** Mikor szerepelt utoljára a válaszban (ms). */
  lastSeenMs: number;
  /** Korábbi pozíciók [lon, lat], legfeljebb 24. */
  trail: [number, number][];
};
