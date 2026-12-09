import { Camera, Map, UserLocation, type CameraRef, type MapRef } from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StatusBar, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { DEFAULT_AIRPORT } from '../config/airports';
import { findAirportByIata, findAnyAirport } from '../config/worldAirports';
import { createAirlabsClient, createAirlabsUsageStore } from '../data/airlabs';
import { findPlane } from '../data/findPlane';
import { planeColor } from './planeColor';
import { activeCount, describeFilters, matches, type Filters } from '../search/filters';
import { FilterChip } from '../search/FilterChip';
import { searchWorld, type WorldHit } from '../search/search';
import { SearchSheet } from '../search/SearchSheet';
import { useFilterHits } from '../search/useFilterHits';
import { largeAirportsNear } from '../config/largeAirports';
import { useTrailPref } from '../settings/trailPrefs';
import { useIntroPref } from '../intro/useStartupIntro';
import { estimateRunway, runwaysOf, sameGuess, type RunwayGuess } from '../airport/runway';
import { parseMetar } from '../weather/metar';
import { createMetarClient } from '../weather/metarClient';
import { useMetar } from '../weather/useMetar';
import { useWorldPick } from '../search/useWorldPick';
import { usePref } from '../settings/jsonPref';
import { createForecastClient } from '../weather/forecast';
import { resolveHere } from '../weather/herePlace';
import { createPlaceSearch, parsePlaces, parseRainLayer, PLACES_KEY, RAIN_LAYER_KEY, type Place } from '../weather/places';
import { createRadarClient } from '../weather/radar';
import { RainLayer } from '../weather/RainLayer';
import { useRadarTiles } from '../weather/useRadarTiles';
import { WeatherSheet } from '../weather/WeatherSheet';
import type { Plane } from '../data/types';
import { needsSwitchConfirm, nextSheetMode, OPEN_MODE, refocusAfter, selectMode, type SheetEvent, type SheetMode } from '../plane/sheetMode';
import { useFollowCamera } from '../plane/useFollowCamera';
import { createRouteSources } from '../plane/routeSources';
import { matchFlights } from '../schedule/match';
import { posAt } from '../data/deadReckoning';
import { createPhotoClient } from '../data/photo';
import { createRouteClient } from '../data/route';
import { sharedPacer, usePlanePolling } from '../data/usePlanePolling';
import { PlaneSheet, SHEET_PEEK } from '../plane/PlaneSheet';
import { useSelectedPlane } from '../plane/useSelectedPlane';
import { type Theme } from '../theme/tokens';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import { CompassButton } from './CompassButton';
import { northStop } from './compass';
import { LocateButton } from './LocateButton';
import { bottomLayout } from './bottomLayout';
import { useShareCard } from '../share/useShareCard';
import { PlaneLayer } from './PlaneLayer';
import { RouteLayer } from './RouteLayer';
import { AirportLayer } from '../airport/AirportLayer';
import { AIRPORT_PEEK, AirportPanel } from '../airport/AirportPanel';
import type { Stop } from '../plane/sheetSnap';
import { useAirportTraffic } from '../airport/useAirportTraffic';
import { isRoutePlausible } from '../airport/routeCheck';
import { StatusPill } from './StatusPill';
import { asyncModeStore } from '../radio/modeStore';
import { DOCK_MINI, RadioDock } from '../radio/RadioDock';
import { createExpoRadioPlayer } from '../radio/RadioPlayer';
import { useRadioMulti } from '../radio/useRadioMulti';
import { airportZoomFor, showGroundAt, viewKmFromBounds } from './viewport';
import { Plane3DLayer } from './Plane3DLayer';
import { TiltButton, TiltSlider } from './TiltControls';
import { BackToPlaneButton } from './BackToPlaneButton';
import { pickAtAirportTap } from './tapPick';
import { metersPerPx } from './mapMath';
import { isNotAircraft } from './planeFeatures';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { floatingCenter } from './elevatedHit';
import { ALT_SCALE } from './plane3dFeatures';
import { next3D } from './tilt';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createScheduleClient } from '../schedule/client';
import { scheduleIcaoFor } from '../schedule/scheduleScope';
import { scheduleStatusText, useSchedule } from '../schedule/useSchedule';
import { SettingsSheet } from '../settings/SettingsSheet';
import type { Credentials } from '../setup/credentials';
import { ReplaceDialog } from '../setup/ReplaceDialog';
import { resetServiceState } from '../setup/resetService';
import type { Service } from '../setup/verify';
import { useLabelPrefs } from '../settings/useLabelPrefs';
import { unitsOf, useUnitSystem } from '../settings/unitPrefs';
import { useProMode } from '../settings/proPrefs';
import { usePlaneColors } from '../settings/planeColorPrefs';

const START_ZOOM = 9;
/** A rajzolt gépek köre a látható terület sugarának ennyiszerese (görgetéshez ráhagyás). */
const VIEW_MARGIN = 1.5;
const LOCATE_ZOOM = 10;
/** Új függőség nélkül: felül az Android állapotsor, alul a navigációs sáv helye. */
const insets = { top: StatusBar.currentHeight ?? 24, bottom: 48 };
/** A rádió-buborék magassága és alsó helye. */
const DOCK_H = 68;
const DOCK_BOTTOM = insets.bottom + 20;

export function MapScreen({ credentials, onCredentialsChange }: { credentials: Credentials; onCredentialsChange(next: Credentials): void }) {
  const { theme } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const cameraRef = useRef<CameraRef>(null);
  const mapRef = useRef<MapRef>(null);
  const [center, setCenter] = useState({ lat: DEFAULT_AIRPORT.lat, lon: DEFAULT_AIRPORT.lon });
  const [viewKm, setViewKm] = useState(60);
  /** A térkép aktuális nagyítása (a reptérválasztáshoz). */
  const zoomRef = useRef<number | undefined>(undefined);
  /** A térkép döntése (fok, egészre kerekítve): 15° fölött 3D nézet. */
  const [pitch, setPitch] = useState(0);
  // A 3D mód holtsávval: 15° fölött be, 12° alatt ki (a küszöb körül ne kapcsolgasson).
  const [mode3d, setMode3d] = useState(false);
  useEffect(() => setMode3d((m) => next3D(m, pitch)), [pitch]);
  /** A 3D gomb és a csúszka: a térkép döntése (húzás közben azonnal). */
  const tiltTo = (deg: number, duration = 300) => void cameraRef.current?.setStop({ pitch: deg, duration });
  const [hasLocation, setHasLocation] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [bearing, setBearing] = useState(0);
  const [airportIcao, setAirportIcao] = useState<string | null>(null);
  const airport = airportIcao ? (findAnyAirport(airportIcao) ?? null) : null;
  const [airportStop, setAirportStop] = useState<Stop>('half');
  const { planesRef, status } = usePlanePolling({
    center,
    viewKm,
    focus: airport ? { lat: airport.lat, lon: airport.lon } : undefined,
  });
  const routeClient = useMemo(() => createRouteClient({ fetchFn: fetch }), []);
  const photoEmail = credentials.photoEmail;
  const [replaceTarget, setReplaceTarget] = useState<Service | 'email' | null>(null);
  const photoClient = useMemo(
    () => createPhotoClient({ fetchFn: fetch, contact: photoEmail || null }),
    [photoEmail],
  );
  // A kulcsok a telefonon tárolódnak (első indítás varázsló); a kliensek kulcsváltáskor újra létrejönnek.
  const scheduleKey = credentials.aerodataboxKey;
  const scheduleClient = useMemo(
    () => createScheduleClient({ fetchFn: fetch, apiKey: scheduleKey, kv: AsyncStorage }),
    [scheduleKey],
  );
  // Menetrend csak nagy reptérhez: a kis repterek lekérése csak a havi keretet fogyasztaná.
  const scheduleIcao = scheduleIcaoFor(airport);
  const sched = useSchedule({ icao: scheduleIcao, client: scheduleClient });
  const schedule = sched.state.kind === 'ok' ? sched.state.flights : null;
  const airlabsKey = credentials.airlabsKey;
  const airlabsUsage = useMemo(() => createAirlabsUsageStore(AsyncStorage), []);
  // Az útvonalforrás refen át látja a friss menetrendet és nézetet, így nem kell újra létrehozni.
  const liveRef = useRef({ schedule, airport, center, viewKm });
  liveRef.current = { schedule, airport, center, viewKm };
  const routeSources = useMemo(
    () =>
      createRouteSources({
        flightOf: (hex) => {
          const { schedule: fl, airport: ap } = liveRef.current;
          if (!fl || !ap || !planesRef.current.has(hex)) return undefined;
          // Az összes géppel párosít, mint a lista, így ugyanazt adja.
          const f = matchFlights(fl, planesRef.current.values(), Date.now()).get(hex);
          return f ? { flight: f, airport: ap } : undefined;
        },
        airlabs: createAirlabsClient({ fetchFn: fetch, apiKey: airlabsKey, usage: airlabsUsage }),
        adsbdb: routeClient,
        view: () => ({ ...liveRef.current.center, viewKm: liveRef.current.viewKm }),
        lookup: { byIcao: findAnyAirport, byIata: findAirportByIata },
      }),
    [planesRef, airlabsKey, airlabsUsage, routeClient],
  );
  const { selection, select, clear } = useSelectedPlane({ planesRef, routeClient: routeSources, photoClient });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [weatherOpen, setWeatherOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [rainOn, setRainOn] = usePref(AsyncStorage, RAIN_LAYER_KEY, parseRainLayer, false);
  const [places, setPlaces] = usePref<Place[]>(AsyncStorage, PLACES_KEY, parsePlaces, NO_PLACES);
  const weather = useMemo(
    () => ({
      forecast: createForecastClient({ fetchFn: fetch }),
      radar: createRadarClient({ fetchFn: fetch }),
      places: createPlaceSearch({ fetchFn: fetch }),
    }),
    [],
  );
  const radar = useRadarTiles(rainOn || weatherOpen, { latest: weather.radar.latest });
  const centerRef = useRef({ lat: DEFAULT_AIRPORT.lat, lon: DEFAULT_AIRPORT.lon });
  const [searchOpen, setSearchOpen] = useState(false);
  // Keresés és szűrők: a szűrő csak a térképre hat, és nem kerül mentésre.
  const [filters, setFilters] = useState<Filters>({});
  const planeFilter = useMemo(
    () => (activeCount(filters) > 0 ? (p: Plane) => matches(p, filters) : undefined),
    [filters],
  );
  const filterHits = useFilterHits(planesRef, planeFilter);
  // Földi gépek csak nagyításnál (kb. 11-es zoom), a közeli nagy repterek körében.
  const groundNear = useMemo(
    // A nagyítás dönt (nem a látott terület): 3D-ben a döntéstől a terület a horizontig nő.
    () => (showGroundAt(zoomRef.current) ? largeAirportsNear(center, Math.min(viewKm, 30) + 5) : []),
    [center, viewKm],
  );
  const { prefs: labels, setPrefs: setLabels } = useLabelPrefs(AsyncStorage);
  const { system: unitSystem, setSystem: setUnitSystem } = useUnitSystem(AsyncStorage);
  const units = unitsOf(unitSystem);
  // Megosztható kártya: a térkép egy pillanatra a gépre áll, a kép a megosztó menübe megy.
  const share = useShareCard({
    selection,
    units,
    cameraRef,
    mapRef,
    camera: () => ({
      center: [centerRef.current.lon, centerRef.current.lat],
      zoom: zoomRef.current ?? START_ZOOM,
      bearing,
      pitch,
      // A térkép alja a nyitott adatlap vagy reptér panel fölött: ezzel a margóval állt, így is áll vissza.
      padding: { top: 0, left: 0, right: 0, bottom: sheetOpen ? sheetVisible : panelVisible },
    }),
    onError: setMessage,
  });
  const { pro, setPro } = useProMode(AsyncStorage);
  const { trail, setTrail } = useTrailPref(AsyncStorage);
  const { intro, setIntro } = useIntroPref(AsyncStorage);
  const traffic = useAirportTraffic({ planesRef, airport, routeClient, schedule });
  const rolesRef = traffic.rolesRef;
  // Infó fül: METAR reptér módban (10 percenként), a pálya becslése csak nyitott fülnél, a gépadattal egy ütemben (10 s).
  const metarClient = useMemo(() => createMetarClient({ fetchFn: fetch }), []);
  const metar = useMetar(airport?.icao ?? null, metarClient);
  const metarWind = useMemo(() => (metar.kind === 'ok' ? parseMetar(metar.report.raw).summary.wind : undefined), [metar]);
  const [infoOpen, setInfoOpen] = useState(false);
  const [runway, setRunway] = useState<RunwayGuess>(null);
  // Csak valódi változásnál rajzolódik újra a képernyő.
  const setRunwayIfChanged = (next: RunwayGuess) => setRunway((prev) => (sameGuess(prev, next) ? prev : next));
  useEffect(() => {
    if (!airport || !infoOpen) {
      setRunway(null);
      return;
    }
    const runways = runwaysOf(airport.icao);
    const update = () =>
      setRunwayIfChanged(estimateRunway({ runways, airport, planes: planesRef.current.values(), roles: rolesRef.current, wind: metarWind, nowMs: Date.now() }));
    update();
    const t = setInterval(update, 10_000);
    return () => clearInterval(t);
  }, [airport?.icao, infoOpen, metarWind, planesRef, rolesRef]); // eslint-disable-line react-hooks/exhaustive-deps
  const airportOnRef = useRef(false);
  airportOnRef.current = !!airport;
  // A szín a gép jelzőiből és mozgásából jön (katonai, le-/felszálló csak reptér módban, helikopter), minden módban.
  // A választott gépszínek refen át: a színválasztás ne hozza létre újra a rajzolót.
  const { colors: planeColors, setColors: setPlaneColors } = usePlaneColors(AsyncStorage);
  const planeColorsRef = useRef(planeColors);
  planeColorsRef.current = planeColors;
  const colorOf = useCallback(
    (hex: string) => {
      const p = planesRef.current.get(hex);
      return p
        ? planeColor(p, airportOnRef.current ? rolesRef.current.get(hex) : undefined, planeColorsRef.current)
        : undefined;
    },
    [planesRef, rolesRef],
  );
  const [sheetMode, setSheetMode] = useState<SheetMode>(OPEN_MODE);
  const [dockCollapsed, setDockCollapsed] = useState(true);
  // Rádió: csatornánként saját lejátszó és hangerő; egyszerre több csatorna is szólhat.
  const radio = useRadioMulti({ airport: DEFAULT_AIRPORT, store: asyncModeStore, kv: AsyncStorage, makePlayer: createExpoRadioPlayer });
  const { height } = useWindowDimensions();
  const sheetOpen = selection.kind !== 'none';
  const selectedHex = selection.kind === 'none' ? null : selection.plane.hex;
  const route = selection.kind === 'live' && selection.route !== 'loading' ? selection.route : null;
  // Bizonytalan (a gép mozgásával ellentmondó) útvonalhoz nem rajzolunk szaggatott vonalat.
  const dest =
    route && selection.kind === 'live' && isRoutePlausible(selection.plane, route) ? route.destination : undefined;
  const sheetH = Math.round(height * 0.6);
  /** A lapból éppen látható rész: ennyivel kell a térkép alját „feljebb tolni”. */
  const sheetVisible = !sheetOpen ? 0 : sheetMode.view === 'open' ? sheetH : SHEET_PEEK;
  const panelH = Math.round(height * 0.5);
  /** Felhúzva a felső gombsor alá ér. */
  const panelFullH = Math.max(panelH, Math.round(height - (insets.top + 12 + 44 + 12)));
  /** A térkép alját ennyivel toljuk fel: teljes állásban is csak a fél magassággal, hogy maradjon térkép. */
  const padOf = (st: Stop) => (st === 'peek' ? AIRPORT_PEEK : panelH);
  /** A reptér panelből látható rész (ha nincs nyitva gép-adatlap). */
  const panelVisible = !airport || sheetOpen ? 0 : padOf(airportStop);
  /** A képernyő alján éppen elfoglalt magasság: lap, reptér panel vagy rádió-buborék. */
  const { dockShown, dockBottom, bottomUsed } = bottomLayout({
    sheet: !sheetOpen ? 'none' : sheetMode.view === 'open' ? 'open' : 'peek',
    sheetVisible,
    airport: !airport ? 'none' : airportStop === 'peek' ? 'peek' : 'open',
    panelVisible,
    dockCollapsed,
    dockBase: DOCK_BOTTOM,
    dockMini: DOCK_MINI,
    dockH: DOCK_H,
    gap: 12,
  });

  const focusAirport = (icao: string, bottom: number, zoom?: number) => {
    const a = findAnyAirport(icao);
    if (!a) return;
    cameraRef.current?.easeTo({
      center: [a.lon, a.lat],
      ...(zoom ? { zoom } : {}),
      padding: { top: 0, left: 0, right: 0, bottom },
      duration: 700,
    });
  };
  const enterAirport = (icao: string) => {
    clear();
    setInfoOpen(false); // a panel az Érkezők füllel nyílik
    setAirportIcao(icao);
    setAirportStop('half');
    // Csak ráközelít: ha már közelebb vagy, a nagyítás megmarad.
    focusAirport(icao, panelH, airportZoomFor(zoomRef.current));
  };
  const exitAirport = () => {
    setAirportIcao(null);
    setInfoOpen(false);
    cameraRef.current?.easeTo({ center: [center.lon, center.lat], padding: { top: 0, left: 0, right: 0, bottom: 0 }, duration: 400 });
  };
  const changeAirportStop = (next: Stop) => {
    setAirportStop(next);
    if (airportIcao) focusAirport(airportIcao, padOf(next));
  };

  // A kiválasztott gépet a lap fölé viszi (kiválasztáskor és a lap nyitásakor/csukásakor).
  /** 3D-ben a kamera a lebegő gépre áll (a földi helye előre tolva), laposan a földi helyére. */
  const cameraTarget = (p: Plane, nowMs: number) => {
    const pos = posAt(p, nowMs);
    if (!mode3d || p.onGround || p.altFt === undefined) return pos;
    return floatingCenter(pos, p.altFt * 0.3048 * ALT_SCALE, pitch, bearing);
  };
  const focusPlane = (hex: string, bottom: number) => {
    const p = planesRef.current.get(hex);
    if (!p) return;
    const pos = cameraTarget(p, Date.now());
    cameraRef.current?.easeTo({
      center: [pos.lon, pos.lat],
      padding: { top: 0, left: 0, right: 0, bottom },
      duration: 600,
    });
  };
  /** Minden ugrás/gépválasztás új „generáció”: a korábban indított keresés eredménye érvényét veszti. */
  const searchGen = useRef(0);
  // Világkeresés találata: betöltve azonnal megnyílik, különben a térkép odaúszik és megvárja (max. 15 s).
  const pendingPick = useWorldPick({
    planesRef,
    onArrive: (hex) => selectAndFocus(hex),
    onTimeout: () => setMessage('Most nem látható'),
    moveTo: (hit) => {
      // A nyitott (esetleg követő) adatlap bezárul, különben a követés visszarántaná a kamerát.
      if (sheetOpen) clear();
      searchGen.current++;
      cameraRef.current?.easeTo({ center: [hit.lon, hit.lat], padding: { top: 0, left: 0, right: 0, bottom: 0 }, duration: 800 });
    },
  });
  const selectAndFocus = (hex: string) => {
    searchGen.current++;
    pendingPick.cancel();
    select(hex);
    // 3D-ben azonnal követ: a kamera a lebegő gépre áll, és vele mozog.
    setSheetMode(selectMode(mode3d));
    focusPlane(hex, sheetH);
  };
  /**
   * Gépválasztás a térképről vagy a keresőből. Követés közben egy másik gépre váltás leállítja a követést,
   * ezért előbb rákérdez (OK: átvált, Mégse: marad minden).
   */
  const [switchAsk, setSwitchAsk] = useState<{ hex: string; title: string; message: string } | null>(null);
  const requestSelect = (hex: string) => {
    if (!needsSwitchConfirm(sheetMode, selectedHex, hex)) {
      selectAndFocus(hex);
      return;
    }
    const nameOf = (h: string | null) => {
      const p = h ? planesRef.current.get(h) : undefined;
      return p?.callsign ?? p?.reg ?? h ?? '';
    };
    setSwitchAsk({
      hex,
      title: mode3d ? 'Követés átváltása' : 'Követés leállítása',
      message:
        `Most a(z) ${nameOf(selectedHex)} gépet követed. Átváltasz a(z) ${nameOf(hex)} gépre? ` +
        (mode3d ? 'A követés az új gépre kerül.' : 'A mostani követés leáll.'),
    });
  };
  const pickWorld = (hit: WorldHit) => {
    setSearchOpen(false);
    pendingPick.pick(hit);
  };
  /** Minden adatlap-esemény itt dől el (sheetMode); a térkép csak a nem követett lapnál igazodik a lap méretéhez. */
  const onSheetEvent = (e: SheetEvent) => {
    const next = nextSheetMode(sheetMode, e, sheetOpen);
    if (next === 'close') {
      clear();
      return;
    }
    if (next === 'none') {
      // Térképre koppintás zárt lapnál: reptér módban a panel csukódik, mint eddig.
      if (e === 'mapTap' && airport && airportStop !== 'peek') changeAirportStop('peek');
      return;
    }
    setSheetMode(next);
    if (refocusAfter(sheetMode, next, e) && selectedHex) {
      focusPlane(selectedHex, next.view === 'open' ? sheetH : SHEET_PEEK);
    }
  };
  // Követő mód: másodpercenként a gépre úsztat, amíg a lap él és a követés nem szünetel.
  useFollowCamera({
    // Kártyakészítés alatt szünetel: a pillanatképhez a kamera a gépre áll, a követés ne húzza el.
    active: sheetOpen && selection.kind === 'live' && sheetMode.follow === 'on' && !share.sharing,
    hex: selectedHex,
    planesRef,
    cameraRef,
    bottom: sheetVisible,
    target: mode3d ? cameraTarget : undefined,
  });
  // A gép eltűnésekor a követés leáll, és a lap kinyílik, hogy látsszon a „Nincs friss adat”.
  useEffect(() => {
    if (selection.kind === 'stale') setSheetMode((m) => (m.follow === 'off' && m.view === 'open' ? m : (nextSheetMode(m, 'planeLost', true) as SheetMode)));
  }, [selection.kind]);
  const closeSheet = clear;
  // Bármilyen bezárásnál (gomb, térképre koppintás, elévülés) a térkép visszakapja a teljes képernyőt.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !sheetOpen) {
      cameraRef.current?.easeTo({
        center: [center.lon, center.lat],
        padding: { top: 0, left: 0, right: 0, bottom: airport ? padOf(airportStop) : 0 },
        duration: 400,
      });
    }
    wasOpen.current = sheetOpen;
  }, [sheetOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 3000);
    return () => clearTimeout(t);
  }, [message]);


  return (
    <View style={styles.root}>
      <Map
        ref={mapRef}
        onDidFinishRenderingMapFully={share.onMapRendered}
        style={StyleSheet.absoluteFill}
        mapStyle={theme.mapStyle}
        logo={false} // a MapLibre a Beállítások → Adatforrások között szerepel; az ⓘ (térképadat) marad
        onPress={() => {
          setStatusOpen(false);
          onSheetEvent('mapTap');
        }}
        onRegionWillChange={(e) => {
          // Kézi mozgatás: a függő világkeresési választás érvényét veszti.
          if (e.nativeEvent.userInteraction) pendingPick.cancel();
          // Kézi húzás vagy nagyítás követés közben: a követés szünetel (Vissza a géphez folytatja).
          if (e.nativeEvent.userInteraction && sheetOpen && sheetMode.follow === 'on') onSheetEvent('userPan');
        }}
        onRegionIsChanging={(e) => {
          // Csak egész fokonként frissít, hogy ne renderelje újra folyton a képernyőt.
          const b = Math.round(e.nativeEvent.bearing);
          setBearing((prev) => (prev === b ? prev : b));
          // A 3D gépek mérete a csípés közben is a mostani nagyítást kövesse (ne ugorjon a mozdulat végén).
          zoomRef.current = e.nativeEvent.zoom;
          const pt = Math.round(e.nativeEvent.pitch);
          setPitch((prev) => (prev === pt ? prev : pt));
        }}
        onRegionDidChange={(e) => {
          const { center: c, bounds } = e.nativeEvent;
          zoomRef.current = e.nativeEvent.zoom;
          setPitch(Math.round(e.nativeEvent.pitch));
          setBearing(e.nativeEvent.bearing);
          setCenter({ lat: c[1], lon: c[0] });
          centerRef.current = { lat: c[1], lon: c[0] };
          setViewKm(viewKmFromBounds(c, bounds));
        }}
      >
        <Camera
          ref={cameraRef}
          initialViewState={{ center: [DEFAULT_AIRPORT.lon, DEFAULT_AIRPORT.lat], zoom: START_ZOOM }}
        />
        {hasLocation && <UserLocation />}
        <AirportLayer
          center={center}
          selected={airport}
          onSelect={(a, tap) => {
            // A torony mellett álló földi gépre koppintva a gép nyer, ha közelebb van az ujjhoz (fél ikonnyira).
            const now = Date.now();
            // Csak ha a földi gépek látszanak is (11-es nagyítástól).
            const ground = !showGroundAt(zoomRef.current) ? [] : [...planesRef.current.values()]
              .filter((p) => p.onGround && !isNotAircraft(p))
              .map((p) => ({ hex: p.hex, ...posAt(p, now) }));
            const pick = pickAtAirportTap(tap, a, ground, 16 * metersPerPx(tap.lat, zoomRef.current ?? START_ZOOM));
            if (pick.kind === 'plane') requestSelect(pick.hex);
            else if (a.kind === 'heliport') setMessage(`Helikopter-leszálló: ${a.name}`);
            else enterAirport(a.icao);
          }}
        />
        {/* A csapadék minden saját réteg (földi gépek, reptérjelek, útvonalak, gépek) alá kerül; a legalsó a földi gépeké. */}
        {rainOn && <RainLayer tileUrl={radar?.tileUrl ?? null} beforeId="planes-ground-symbols" />}
        <RouteLayer planesRef={planesRef} showTrail={trail} mode3d={mode3d} hex={selectedHex} dest={dest ? { lat: dest.lat, lon: dest.lon } : undefined} />
        <PlaneLayer
          mode3d={mode3d}
          planesRef={planesRef}
          labels={labels}
          units={units}
          groundNear={groundNear}
          onSelect={requestSelect}
          colorOf={colorOf}
          within={{ lat: center.lat, lon: center.lon, km: Math.max(viewKm * VIEW_MARGIN, 60) }}
          keep={selectedHex ?? undefined}
          filter={planeFilter}
        />
        {/* A 2D réteg után: a 3D rétegek a „planes-symbols” alá kerülnek (beforeId), ami ekkor már létezik. */}
        {mode3d && (
          <Plane3DLayer
            planesRef={planesRef}
            zoomRef={zoomRef}
            colorOf={colorOf}
            within={{ lat: center.lat, lon: center.lon, km: Math.max(viewKm * VIEW_MARGIN, 60) }}
            keep={selectedHex ?? undefined}
            filter={planeFilter}
            cam={{ lat: center.lat, lon: center.lon, bearing, pitch, zoom: zoomRef.current ?? START_ZOOM, screenH: height }}
            onSelect={requestSelect}
          />
        )}
      </Map>

      <View style={[styles.top, { top: insets.top + 12 }]} pointerEvents="box-none">
        <View style={styles.btnGroup}>
          <Pressable
            onPress={() => setSearchOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Keresés és szűrők"
            style={({ pressed }) => [styles.roundBtn, pressed && styles.dim]}
          >
            <Text style={[styles.btnText, styles.searchGlyph]}>⌕</Text>
          </Pressable>
          <TiltButton on={mode3d} onTilt={(d) => tiltTo(d)} />
        </View>
        <StatusPill status={status} open={statusOpen} onOpenChange={setStatusOpen} />
        <View style={styles.btnGroup}>
          <Pressable
            onPress={() => setWeatherOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Időjárás"
            style={({ pressed }) => [styles.roundBtn, pressed && styles.dim]}
          >
            <Text style={[styles.btnText, styles.weatherGlyph]}>{'\u2601\uFE0E'}</Text>
          </Pressable>
          <Pressable
            onPress={() => setSettingsOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Beállítások"
            style={({ pressed }) => [styles.roundBtn, pressed && styles.dim]}
          >
            <Text style={styles.btnText}>⚙</Text>
          </Pressable>
        </View>
      </View>

      {mode3d && (
        <View style={[styles.tilt, { top: insets.top + 12 + 44 + 16 }]}>
          <TiltSlider pitch={pitch} height={Math.round(height * 0.4)} onTilt={(d) => tiltTo(d, 0)} onRelease={(d) => tiltTo(d)} />
        </View>
      )}

      {activeCount(filters) > 0 && (
        <View style={[styles.chipRow, { top: insets.top + 12 + 44 + 8 }]} pointerEvents="box-none">
          <FilterChip
            text={describeFilters(filters)}
            count={filterHits}
            onPress={() => setSearchOpen(true)}
            onClear={() => setFilters({})}
          />
        </View>
      )}

      <View style={[styles.locate, { bottom: bottomUsed + 12 }]}>
        {sheetOpen && sheetMode.follow === 'paused' && (
          <BackToPlaneButton onPress={() => onSheetEvent('backToPlane')} />
        )}
        <CompassButton
          bearing={bearing}
          onReset={() => {
            // Követés közben a kameragomb szünetelteti a követést, különben a következő úsztatás félbeszakítaná.
            if (sheetOpen && sheetMode.follow === 'on') onSheetEvent('cameraButton');
            cameraRef.current?.easeTo(northStop([center.lon, center.lat], sheetOpen ? sheetVisible : panelVisible));
          }}
        />
        <LocateButton
          onPermission={setHasLocation}
          onMessage={setMessage}
          onLocated={(p) => {
            if (sheetOpen && sheetMode.follow === 'on') onSheetEvent('cameraButton');
            cameraRef.current?.flyTo({ center: [p.lon, p.lat], zoom: LOCATE_ZOOM, duration: 1200 });
          }}
        />
      </View>

      {airport && (
        <AirportPanel
          units={units}
          hidden={sheetOpen}
          airport={airport}
          arrivals={traffic.arrivals}
          departures={traffic.departures}
          height={panelFullH}
          halfHeight={panelH}
          stop={airportStop}
          onStopChange={changeAirportStop}
          onJump={(hex) => {
            searchGen.current++;
            pendingPick.cancel();
            focusPlane(hex, panelVisible);
          }}
          onSearch={async (q, signal) => {
            pendingPick.cancel();
            const gen = searchGen.current;
            const found = await findPlane(q, { fetchFn: fetch, pacer: sharedPacer() });
            // Közben becsukta a sort, gépre ugrott vagy gépet nyitott: a késői találat nem mozgatja a térképet.
            if (signal.aborted || gen !== searchGen.current) return false;
            if (!found) return false;
            cameraRef.current?.easeTo({
              center: [found.lon, found.lat],
              padding: { top: 0, left: 0, right: 0, bottom: padOf('half') },
              duration: 600,
            });
            return true;
          }}
          getPhoto={photoClient.getPhoto}
          scheduleText={
            !scheduleIcao ? 'Kis reptér – nincs menetrend' : sched.refreshing ? 'Frissítés…' : scheduleStatusText(sched.state)
          }
          onRefresh={!scheduleIcao || (sched.state.kind === 'none' && sched.state.reason === 'nokey') ? undefined : sched.refresh}
          fromSchedule={!!schedule}
          onExit={exitAirport}
          radio={radio}
          metar={metar}
          runway={runway}
          onInfoOpenChange={setInfoOpen}
        />
      )}

      {dockShown && (
        <RadioDock
          radio={radio}
          airport={DEFAULT_AIRPORT}
          bottom={dockBottom}
          collapsed={dockCollapsed}
          onCollapsedChange={setDockCollapsed}
        />
      )}

      <PlaneSheet
        units={units}
        pro={pro}
        selection={selection}
        height={sheetH}
        mode={sheetMode}
        onEvent={onSheetEvent}
        onClose={closeSheet}
        onShare={share.onShare}
        sharing={share.sharing}
      />
      {share.element}

      <SearchSheet
        visible={searchOpen}
        onClose={() => setSearchOpen(false)}
        // Csak a levegőben lévők, ahogy a térkép is mutatja.
        planes={() => [...planesRef.current.values()].filter((p) => !p.onGround)}
        filters={filters}
        onFiltersChange={setFilters}
        onPickLoaded={(hex) => {
          setSearchOpen(false);
          requestSelect(hex);
        }}
        onPickWorld={pickWorld}
        searchWorld={(q) => searchWorld(q, { fetchFn: fetch, pacer: sharedPacer() })}
      />

      <ConfirmDialog
        visible={switchAsk !== null}
        title={switchAsk?.title ?? ''}
        message={switchAsk?.message ?? ''}
        onConfirm={() => {
          if (switchAsk) selectAndFocus(switchAsk.hex);
          setSwitchAsk(null);
        }}
        onCancel={() => setSwitchAsk(null)}
      />

      <SettingsSheet
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        loadQuota={scheduleClient.quota}
        credentials={credentials}
        onReplace={setReplaceTarget}
        labels={labels}
        onLabelsChange={setLabels}
        loadAirlabsUsage={airlabsUsage.load}
        unitSystem={unitSystem}
        onUnitSystemChange={setUnitSystem}
        pro={pro}
        onProChange={setPro}
        trail={trail}
        onTrailChange={setTrail}
        intro={intro}
        onIntroChange={setIntro}
        planeColors={planeColors}
        onPlaneColorsChange={setPlaneColors}
      />
      <WeatherSheet
        visible={weatherOpen}
        onClose={() => setWeatherOpen(false)}
        rainOn={rainOn}
        onRainChange={setRainOn}
        radarTileUrl={radar?.tileUrl ?? null}
        unitSystem={unitSystem}
        places={places}
        onPlacesChange={setPlaces}
        loadHere={() =>
          resolveHere({
            permission: async () => {
              const { granted } = await Location.requestForegroundPermissionsAsync();
              setHasLocation(granted);
              return granted;
            },
            api: {
              last: () => Location.getLastKnownPositionAsync({ maxAge: 60_000 }),
              current: () => Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
            },
            reverse: (lat, lon) => Location.reverseGeocodeAsync({ latitude: lat, longitude: lon }),
            mapCenter: centerRef.current,
            timeoutMs: 8000,
          })
        }
        getForecast={weather.forecast.get}
        search={weather.places.search}
      />
      <ReplaceDialog
        target={replaceTarget}
        credentials={credentials}
        fetchFn={fetch}
        onClose={() => setReplaceTarget(null)}
        onReplaced={async (next, target) => {
          // Az új kulcs nulláról számol: a régi keret vagy „rossz kulcs” állapot nem blokkolja.
          if (target !== 'email') await resetServiceState(target, AsyncStorage);
          onCredentialsChange(next);
          setReplaceTarget(null);
        }}
      />

      {message && (
        <View style={[styles.toast, { bottom: insets.bottom + 100 }]} accessibilityLiveRegion="assertive">
          <Text style={styles.toastText}>{message}</Text>
        </View>
      )}
    </View>
  );
}

const NO_PLACES: Place[] = [];

const makeStyles = (t: Theme) => StyleSheet.create({
  root: { flex: 1, backgroundColor: t.mapBase },
  top: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  /** A döntés-csúszka 3D módban, a bal oldalon. */
  tilt: { position: 'absolute', left: 16 },
  // A nagyító jele alapból apró: nagyobb betűvel jól látszik.
  searchGlyph: { fontSize: 24, lineHeight: 28 },
  chipRow: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  btnGroup: { flexDirection: 'row', gap: 8 },
  weatherGlyph: { fontSize: 20, lineHeight: 24 },
  roundBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dim: { opacity: 0.55 },
  btnText: { color: t.text, fontSize: 15, fontWeight: '700' },
  locate: { position: 'absolute', right: 16, gap: 12, alignItems: 'flex-end' },
  toast: {
    position: 'absolute',
    left: 24,
    right: 24,
    padding: 12,
    borderRadius: 12,
    backgroundColor: t.surface2,
    borderWidth: 1,
    borderColor: t.border,
  },
  toastText: { color: t.text, fontSize: 13, textAlign: 'center' },
});
