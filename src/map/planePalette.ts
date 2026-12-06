// Generált fájl: tools/build-plane-icons.py – ne szerkeszd kézzel.

/** A gépikon választható színei (Beállítások → Gépszínek), sorrendben. */
export const PLANE_COLOR_IDS = ['def', 'gold', 'orange', 'red', 'pink', 'magenta', 'purple', 'blue', 'cyan', 'teal', 'green', 'lime', 'white', 'grey'] as const;
export type PlaneColorId = (typeof PLANE_COLOR_IDS)[number];

export const PLANE_COLOR_HEX: Record<PlaneColorId, string> = {
  def: '#FFC83D',
  gold: '#FFE066',
  orange: '#FF9F43',
  red: '#F87171',
  pink: '#FF8AC8',
  magenta: '#E879F9',
  purple: '#A78BFA',
  blue: '#4DA3FF',
  cyan: '#22D3EE',
  teal: '#2DD4BF',
  green: '#4ADE80',
  lime: '#A3E635',
  white: '#F5F7FA',
  grey: '#94A3B8',
};

export const PLANE_COLOR_NAMES: Record<PlaneColorId, string> = {
  def: 'sárga',
  gold: 'citromsárga',
  orange: 'narancs',
  red: 'piros',
  pink: 'rózsaszín',
  magenta: 'bíbor',
  purple: 'lila',
  blue: 'kék',
  cyan: 'cián',
  teal: 'türkiz',
  green: 'zöld',
  lime: 'citromzöld',
  white: 'fehér',
  grey: 'szürke',
};
