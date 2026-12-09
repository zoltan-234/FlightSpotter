// Megosztható gép-kártya (design vászon: A) álló, fotó nélkül D)). Képernyőn kívül rajzoljuk, és képpé alakítjuk.
// Mindig sötét, a világos témától függetlenül: a kép más appokban is ugyanígy nézzen ki.
import { forwardRef, useEffect, type ComponentRef } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import type { ShareCardModel } from './cardModel';

export const CARD_W = 540;
export const CARD_H = 720;

const C = {
  bg: '#0B0F14',
  surface: '#161C24',
  surface2: '#1E2630',
  border: '#2A3440',
  divider: '#222B36',
  dash: '#3A4552',
  text: '#EEF2F6',
  muted: '#A3ADBA',
  yellow: '#FFC83D',
};
const MONO = 'monospace';
const PLANE = require('../../assets/planes/a320-def.png');
const LOGO = require('../../assets/icon.png');

type Props = { model: ShareCardModel; photoUri: string | null; mapUri: string | null; onPhotoDone(): void; onMapDone(): void };

// A képek beúszása (Android: 300 ms) ki van kapcsolva: a kártyát rögtön a betöltés után fényképezzük, különben fakó lenne.
export const ShareCard = forwardRef<ComponentRef<typeof View>, Props>(function ShareCard({ model, photoUri, mapUri, onPhotoDone, onMapDone }, ref) {
  // Fotó nélkül nincs mire várni.
  useEffect(() => {
    if (!photoUri) onPhotoDone();
  }, [photoUri, onPhotoDone]);
  useEffect(() => {
    if (!mapUri) onMapDone();
  }, [mapUri, onMapDone]);

  return (
    <View ref={ref} collapsable={false} style={s.card}>
      {photoUri ? (
        <Image testID="card-photo" source={{ uri: photoUri }} fadeDuration={0} style={s.photo} resizeMode="cover" onLoad={onPhotoDone} onError={onPhotoDone} />
      ) : (
        <View style={[s.photo, s.noPhoto]}>
          <Image source={PLANE} style={s.silhouette} tintColor={C.dash} />
          <Text style={s.muted13}>Erről a gépről nincs fotó</Text>
        </View>
      )}

      <View style={s.body}>
        <View style={s.gap4}>
          <Text style={s.title} numberOfLines={1}>
            {model.title}
          </Text>
          {!!model.sub && (
            <Text style={s.sub} numberOfLines={1}>
              {model.sub}
            </Text>
          )}
        </View>

        {model.route ? (
          <View style={s.route}>
            <View style={s.side}>
              <Text style={s.code}>{model.route.from.code}</Text>
              <Text style={s.place} numberOfLines={1}>
                {model.route.from.name}
              </Text>
            </View>
            <View style={s.track}>
              <View style={s.dash} />
              <Image source={PLANE} style={s.routePlane} tintColor={C.yellow} />
              <View style={s.dash} />
            </View>
            <View style={[s.side, s.sideEnd]}>
              <Text style={s.code}>{model.route.to.code}</Text>
              <Text style={[s.place, s.placeEnd]} numberOfLines={1}>
                {model.route.to.name}
              </Text>
            </View>
          </View>
        ) : (
          <View style={s.unknown}>
            <Text style={s.unknownText}>Útvonal ismeretlen</Text>
          </View>
        )}

        {model.stats.length > 0 && (
          <View style={s.stats}>
            {model.stats.map((st) => (
              <View key={st.label} style={s.gap2}>
                <Text style={s.statLabel}>{st.label}</Text>
                <Text style={s.statValue}>{st.value}</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {mapUri && (
        <View style={s.mapBox}>
          <Image testID="card-map" source={{ uri: mapUri }} fadeDuration={0} style={s.map} resizeMode="cover" onLoad={onMapDone} onError={onMapDone} />
          <Text style={s.osm}>© OpenStreetMap</Text>
        </View>
      )}
      {!!model.credit && (
        <Text style={s.credit} numberOfLines={1}>
          {model.credit}
        </Text>
      )}

      <View style={s.footer}>
        <View style={s.brand}>
          <Image source={LOGO} style={s.logo} />
          <Text style={s.brandText}>FlightSpotter</Text>
        </View>
        <Text style={s.time}>{model.time}</Text>
      </View>
    </View>
  );
});

const s = StyleSheet.create({
  card: { width: CARD_W, height: CARD_H, backgroundColor: C.bg, overflow: 'hidden' },
  photo: { width: CARD_W, height: 210 },
  noPhoto: { backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center', gap: 10 },
  silhouette: { width: 64, height: 64 },
  muted13: { color: C.muted, fontSize: 13 },
  body: { paddingTop: 18, paddingHorizontal: 20, gap: 14 },
  gap4: { gap: 4 },
  gap2: { gap: 2 },
  title: { color: C.text, fontFamily: MONO, fontSize: 34, fontWeight: '700' },
  sub: { color: C.muted, fontSize: 14 },
  route: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  side: { gap: 2, maxWidth: 150 },
  sideEnd: { alignItems: 'flex-end' },
  code: { color: C.text, fontFamily: MONO, fontSize: 30, fontWeight: '700' },
  place: { color: C.muted, fontSize: 12 },
  placeEnd: { textAlign: 'right' },
  track: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  dash: { flex: 1, borderTopWidth: 2, borderStyle: 'dashed', borderColor: C.dash },
  routePlane: { width: 20, height: 20, transform: [{ rotate: '90deg' }] },
  unknown: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14 },
  unknownText: { color: C.muted, fontSize: 14 },
  stats: { flexDirection: 'row', gap: 28 },
  statLabel: { color: C.muted, fontSize: 11, fontWeight: '600', letterSpacing: 0.8 },
  statValue: { color: C.text, fontFamily: MONO, fontSize: 18, fontWeight: '700' },
  mapBox: { marginTop: 14, marginHorizontal: 20, height: 170, borderRadius: 14, borderWidth: 1, borderColor: C.border, overflow: 'hidden' },
  map: { width: '100%', height: '100%' },
  osm: { position: 'absolute', right: 6, bottom: 4, color: C.muted, fontSize: 9 },
  credit: { color: C.muted, fontSize: 11, paddingTop: 6, paddingHorizontal: 20 },
  footer: {
    marginTop: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: C.divider,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 18, height: 18, borderRadius: 4 },
  brandText: { color: C.text, fontSize: 13, fontWeight: '700' },
  time: { color: C.muted, fontSize: 11 },
});
