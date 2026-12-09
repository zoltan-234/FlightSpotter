// A Megosztás gomb bekötése a térképhez: a vezérlő (runShare) lépéseit itt adjuk meg a valódi térképpel,
// a képernyőn kívüli kártyával, a react-native-view-shot-tal és az expo-sharing-gel.
import type { CameraRef, MapRef } from '@maplibre/maplibre-react-native';
import * as Sharing from 'expo-sharing';
import { useCallback, useMemo, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { PixelRatio, StyleSheet, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import type { Units } from '../format/units';
import type { Selection } from '../plane/useSelectedPlane';
import { buildShareCard, type ShareCardModel } from './cardModel';
import { createSharer } from './runShare';
import { CARD_H, CARD_W, ShareCard } from './ShareCard';
import { snapPlaneMap, type CamState } from './snapPlaneMap';

/** Ha a térkép nem jelez kirajzolást (pl. már ott állt), ennyi után is lefényképezzük. */
const RENDER_FALLBACK_MS = 1500;

type Card = { model: ShareCardModel; photoUri: string | null; mapUri: string | null };

export function useShareCard(o: {
  selection: Selection;
  units: Units;
  cameraRef: RefObject<CameraRef | null>;
  mapRef: RefObject<MapRef | null>;
  camera(): CamState;
  onError(msg: string): void;
}) {
  const [sharing, setSharing] = useState(false);
  const [card, setCard] = useState<Card | null>(null);
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  const latest = useRef(o);
  latest.current = o;
  const renderWaiters = useRef<(() => void)[]>([]);
  const laidOut = useRef<(() => void) | null>(null);
  // A kép csak akkor készülhet el, ha a kártya mindkét képe (fotó, térkép) betöltődött vagy hibázott.
  const images = useRef<{ left: number; resolve: (() => void) | null }>({ left: 2, resolve: null });

  /** A térkép `onDidFinishRenderingMapFully` eseménye. */
  const onMapRendered = useCallback(() => {
    const w = renderWaiters.current;
    renderWaiters.current = [];
    w.forEach((r) => r());
  }, []);

  const onImageDone = useCallback(() => {
    images.current.left -= 1;
    if (images.current.left <= 0) images.current.resolve?.();
  }, []);

  const sharer = useMemo(
    () =>
      createSharer({
        snapMap: async () => {
          const { selection, cameraRef, mapRef, camera } = latest.current;
          if (selection.kind === 'none' || !cameraRef.current || !mapRef.current) return null;
          return snapPlaneMap(
            {
              current: camera,
              jumpTo: (s) => cameraRef.current?.jumpTo(s),
              rendered: () =>
                new Promise<void>((resolve) => {
                  renderWaiters.current.push(resolve);
                  setTimeout(resolve, RENDER_FALLBACK_MS);
                }),
              snapshot: async () => {
                const uri = await mapRef.current?.createStaticMapImage({ output: 'file' });
                if (!uri) throw new Error('nincs térképkép');
                return uri.startsWith('file:') ? uri : `file://${uri}`;
              },
            },
            selection.plane,
          );
        },
        showCard: (mapUri) =>
          new Promise<void>((resolve, reject) => {
            const { selection, units } = latest.current;
            if (selection.kind === 'none') return reject(new Error('nincs kijelölt gép'));
            const live = selection.kind === 'live' ? selection : null;
            const route = live && live.route !== 'loading' ? live.route : null;
            const photo = live && live.photo !== 'loading' ? live.photo : null;
            images.current = { left: 2, resolve: null };
            laidOut.current = resolve;
            setCard({ model: buildShareCard(selection.plane, route, photo, units, Date.now()), photoUri: photo?.url ?? null, mapUri });
          }),
        waitPhoto: () =>
          new Promise<void>((resolve) => {
            if (images.current.left <= 0) return resolve();
            images.current.resolve = resolve;
          }),
        capture: () =>
          captureRef(cardRef, {
            result: 'tmpfile',
            format: 'png',
            width: (CARD_W * 2) / PixelRatio.get(),
            height: (CARD_H * 2) / PixelRatio.get(),
          }),
        share: async (uri) => {
          // Közben bezárta az adatlapot: nem dobjuk fel a menüt.
          if (latest.current.selection.kind === 'none') return;
          if (!(await Sharing.isAvailableAsync())) throw new Error('nincs megosztás');
          await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Megosztás' });
        },
        hideCard: () => {
          setCard(null);
          setSharing(false);
        },
        onError: (msg) => latest.current.onError(msg),
      }),
    [],
  );

  const onShare = useCallback(() => {
    if (sharer.busy()) return;
    setSharing(true);
    void sharer.run();
  }, [sharer]);

  const element = card ? (
    // Képernyőn kívül: a felhasználó nem látja, de a nézet megrajzolódik, így képpé alakítható.
    <View
      style={styles.offscreen}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      onLayout={() => {
        laidOut.current?.();
        laidOut.current = null;
      }}
    >
      <ShareCard ref={cardRef} model={card.model} photoUri={card.photoUri} mapUri={card.mapUri} onPhotoDone={onImageDone} onMapDone={onImageDone} />
    </View>
  ) : null;

  return { sharing, onShare, onMapRendered, element };
}

const styles = StyleSheet.create({
  offscreen: { position: 'absolute', left: -10000, top: 0, width: CARD_W, height: CARD_H },
});
