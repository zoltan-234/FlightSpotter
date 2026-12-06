import { createAudioPlayer, setAudioModeAsync, type AudioPlayer, type AudioStatus } from 'expo-audio';

export type PlayerStatus = {
  /** A lejátszó játszani akar (pufferelés közben is igaz lehet). */
  playing: boolean;
  /** Adatra vár. */
  buffering: boolean;
  /** Az adatfolyam véget ért (pl. a szerver lezárta). */
  ended: boolean;
  error: string | null;
  offsetFromLiveS: number | null;
};

/** Vékony réteg a hanglejátszó fölött, hogy a logika tesztelhető és a könyvtár cserélhető legyen. */
export interface RadioPlayer {
  /** Új forrás; a régi adás azonnal elhallgat. */
  load(uri: string, headers: Record<string, string>, meta: { title: string; artist: string }): void;
  /** Elhallgat (csatornaváltás, megszakadás); a zárképernyő-vezérlő megmarad. */
  unload(): void;
  /** Kívülről megállított adás folytatása. */
  resume(): void;
  /** A felhasználó leállította: a zárképernyő-vezérlő és az értesítés is eltűnik. */
  deactivate(): void;
  /** 0..1, már a fül szerinti görbével számolt érték. */
  setVolume(v: number): void;
  onStatus(cb: (s: PlayerStatus) => void): () => void;
  /**
   * Zárképernyő és értesítés: egyszerre csak egy lejátszóé lehet (több csatornánál az elsőként szólóé).
   * `false`: ez a lejátszó nem veszi át betöltéskor, és leállításkor sem nyúl hozzá. `true`: átveszi, az adott felirattal.
   */
  setLockScreen(active: boolean, meta?: { title: string; artist: string }): void;
}

/**
 * Az expo-audio alapú megvalósítás. Egyetlen lejátszó él végig, csak a forrása cserélődik,
 * így a háttérszolgáltatás csatornaváltáskor és újracsatlakozáskor sem áll le.
 */
export function createExpoRadioPlayer(): RadioPlayer {
  let player: AudioPlayer | null = null;
  let lockScreen = false;
  /** Átveheti-e a zárképernyőt (alapból igen: egy csatornánál a mostani viselkedés). */
  let lockAllowed = true;
  let lastMeta: { title: string; artist: string } | null = null;
  let volume = 1;
  const listeners = new Set<(s: PlayerStatus) => void>();

  setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' }).catch(
    () => {},
  );

  const ensure = (): AudioPlayer => {
    if (player) return player;
    const p = createAudioPlayer(null, { updateInterval: 1000 });
    p.volume = volume;
    p.addListener('playbackStatusUpdate', (st: AudioStatus) => {
      const s: PlayerStatus = {
        playing: st.playing,
        buffering: st.isBuffering,
        ended: st.didJustFinish,
        error: st.error ?? null,
        offsetFromLiveS: st.currentOffsetFromLive ?? null,
      };
      listeners.forEach((cb) => cb(s));
    });
    player = p;
    return p;
  };

  return {
    load(uri, headers, meta) {
      const p = ensure();
      p.replace({ uri, headers });
      if (lockAllowed) {
        p.setActiveForLockScreen(true, lastMeta ?? { title: meta.title, artist: meta.artist });
        lockScreen = true;
      }
      p.play();
    },
    unload() {
      player?.pause();
    },
    resume() {
      player?.play();
    },
    deactivate() {
      if (!player) return;
      player.pause();
      if (lockScreen) player.setActiveForLockScreen(false);
      lockScreen = false;
    },
    setVolume(v) {
      volume = v;
      if (player) player.volume = v;
    },
    setLockScreen(active, meta) {
      lockAllowed = active;
      if (meta) lastMeta = meta;
      if (!active) lastMeta = null;
      if (!player) return;
      if (active && lockScreen) {
        // Már az övé: csak a felirat változik (az értesítés újraépítése villanna).
        if (meta) player.updateLockScreenMetadata(meta);
      } else if (active) {
        player.setActiveForLockScreen(true, meta ?? lastMeta ?? { title: '', artist: '' });
        lockScreen = true;
      } else if (lockScreen) {
        player.setActiveForLockScreen(false);
        lockScreen = false;
      }
    },
    onStatus(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}
