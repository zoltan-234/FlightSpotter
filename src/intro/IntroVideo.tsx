// Indító videó: a térkép fölött fut, közben alatta tölt az app. Koppintásra átugorható.
// A videó forrása: video/src/intro (Remotion), renderelve: assets/intro/intro.mp4.
import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet } from 'react-native';

const SOURCE = require('../../assets/intro/intro.mp4');
const FADE_MS = 250;
const SAFETY_MS = 12_000; // ha a lejátszó semmit nem jelez, ne ragadjon be

type Props = { onDone: () => void };

export function IntroVideo({ onDone }: Props) {
  const opacity = useRef(new Animated.Value(1)).current;
  const closing = useRef(false);
  const [ready, setReady] = useState(false);
  // Az elhalványulás alatt a réteg már átengedi az érintést: a vége (onDone) JS-re vár, ami induláskor foglalt lehet.
  const [leaving, setLeaving] = useState(false);

  const player = useVideoPlayer(SOURCE, (p) => {
    p.muted = true;
    p.loop = false;
  });

  const close = useCallback(
    (fade = true) => {
      if (closing.current) return;
      closing.current = true;
      setLeaving(true);
      if (!fade) return onDone();
      Animated.timing(opacity, { toValue: 0, duration: FADE_MS, useNativeDriver: true }).start(() => onDone());
    },
    [onDone, opacity],
  );

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (!alive) return;
        if (reduce) return close(false);
        setReady(true);
        player.play();
      });
    const safety = setTimeout(() => close(), SAFETY_MS);
    return () => {
      alive = false;
      clearTimeout(safety);
    };
  }, [close, player]);

  useEventListener(player, 'playToEnd', () => close());
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') close();
  });

  return (
    <Animated.View
      testID="intro-overlay"
      pointerEvents={leaving ? 'none' : 'auto'}
      style={[StyleSheet.absoluteFill, styles.bg, { opacity }]}
    >
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={() => close()}
        accessibilityRole="button"
        accessibilityLabel="Indító videó, koppints az átugráshoz"
      >
        {ready && (
          <VideoView
            player={player}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            nativeControls={false}
            pointerEvents="none"
            // SurfaceView-val a térkép (szintén natív felület) hidegindításkor a videó fölé kerülhet: a videó nem látszott, de
            // az érintéseket elnyelte. A TextureView a többi nézettel együtt rajzolódik.
            surfaceType="textureView"
          />
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Androidon az elevation dönti el a rajzolási és az érintési sorrendet: a kiemelt gombok (rádió, 8) különben a videó
  // fölé kerülnének, mert a Fabric a köztes nézeteket összevonja, így egy szintre kerülnek a videóval.
  bg: { backgroundColor: '#0B0F14', elevation: 100, zIndex: 100 },
});
