/**
 * Playfield themes. Unlocked by best score; each one repaints the background,
 * the path slab and the accent color used by gems, trails and particles.
 */

export type GameTheme = {
  id: string;
  name: string;
  icon: string;
  /** Best score required to unlock. */
  unlockAt: number;
  /** Background vertical gradient, top -> bottom. */
  bg: [string, string, string];
  /** Top face of the path. */
  pathTop: string;
  /** Extruded side of the path (drawn underneath). */
  pathSide: string;
  /** Very subtle checker on alternating tiles. */
  pathTile: string;
  /** Hairline highlight along the slab edge. */
  pathEdge: string;
  /** Gems, trails, UI accents. */
  accent: string;
  /** Parallax blobs in the background. */
  deco: string;
};

export const THEMES: GameTheme[] = [
  {
    id: 'grass',
    name: 'Grass',
    icon: '🌿',
    unlockAt: 0,
    bg: ['#10513A', '#0A2E21', '#04120C'],
    pathTop: '#46D983',
    pathSide: '#146843',
    pathTile: '#7CEBAA',
    pathEdge: '#B4F7D2',
    accent: '#FFD166',
    deco: '#1E8558',
  },
  {
    id: 'lava',
    name: 'Lava',
    icon: '🔥',
    unlockAt: 25,
    bg: ['#4A1109', '#2A0705', '#120202'],
    pathTop: '#FF7A45',
    pathSide: '#8E2A11',
    pathTile: '#FFB08A',
    pathEdge: '#FFD3B8',
    accent: '#FFE066',
    deco: '#8A2510',
  },
  {
    id: 'snow',
    name: 'Snow',
    icon: '❄',
    unlockAt: 60,
    bg: ['#1B4763', '#0E2A3D', '#04121B'],
    pathTop: '#DCF2FF',
    pathSide: '#5E8FA8',
    pathTile: '#FFFFFF',
    pathEdge: '#FFFFFF',
    accent: '#5CC8FF',
    deco: '#2A6688',
  },
  {
    id: 'space',
    name: 'Space',
    icon: '🌌',
    unlockAt: 120,
    bg: ['#241257', '#120A2E', '#04030F'],
    pathTop: '#8E7DFF',
    pathSide: '#3A2A8E',
    pathTile: '#B9AEFF',
    pathEdge: '#DED6FF',
    accent: '#5AF5D6',
    deco: '#3A2680',
  },
  {
    id: 'sakura',
    name: 'Sakura',
    icon: '🌸',
    unlockAt: 200,
    bg: ['#521A44', '#2E0E26', '#140510'],
    pathTop: '#FFA3C7',
    pathSide: '#9C3E6C',
    pathTile: '#FFD1E3',
    pathEdge: '#FFE3EE',
    accent: '#FFF1A8',
    deco: '#8E3260',
  },
  {
    id: 'desert',
    name: 'Desert',
    icon: '🏜',
    unlockAt: 320,
    bg: ['#563617', '#33200C', '#150A03'],
    pathTop: '#EBBB76',
    pathSide: '#8C5C27',
    pathTile: '#FFDDA8',
    pathEdge: '#FFEDD1',
    accent: '#7FE3C2',
    deco: '#87551F',
  },
];

export const DEFAULT_THEME = THEMES[0];

export function themeById(id: string): GameTheme {
  return THEMES.find(t => t.id === id) ?? DEFAULT_THEME;
}

export function isThemeUnlocked(
  theme: GameTheme,
  best: number,
  adUnlocked: string[] = [],
): boolean {
  return best >= theme.unlockAt || adUnlocked.includes(theme.id);
}

/**
 * Themes the player can pick: everything their best score has earned, plus
 * anything unlocked early by watching an ad.
 */
export function unlockedThemeIds(best: number, adUnlocked: string[] = []): string[] {
  return THEMES.filter(t => isThemeUnlocked(t, best, adUnlocked)).map(t => t.id);
}
