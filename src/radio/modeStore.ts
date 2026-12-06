import AsyncStorage from '@react-native-async-storage/async-storage';
import { STREAM_MODES, type StreamModeId } from './streamModes';

export type ModeStore = {
  get(channelId: string): Promise<StreamModeId | undefined>;
  set(channelId: string, mode: StreamModeId): Promise<void>;
};

const KEY = (channelId: string) => `radio.mode.${channelId}`;
const VALID = new Set<string>(STREAM_MODES.map((m) => m.id));

/** A csatornánként legutóbb működő csatlakozási mód, helyben tárolva. */
export const asyncModeStore: ModeStore = {
  async get(channelId) {
    try {
      const v = await AsyncStorage.getItem(KEY(channelId));
      return v && VALID.has(v) ? (v as StreamModeId) : undefined;
    } catch {
      return undefined;
    }
  },
  async set(channelId, mode) {
    try {
      await AsyncStorage.setItem(KEY(channelId), mode);
    } catch {
      // a mentés hiánya csak lassabb csatlakozást jelent
    }
  },
};
