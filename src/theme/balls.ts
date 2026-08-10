/**
 * Ball skins. Appearance only — no gameplay effect, exactly as designed.
 * Each skin is a 3-stop radial gradient plus a clipped inner pattern, so the
 * whole collection ships without a single image asset.
 */

export type BallPattern = 'none' | 'stripes' | 'dots' | 'ring' | 'flame' | 'stars' | 'bolt' | 'facets';

export type BallSkin = {
  id: string;
  name: string;
  /** Radial gradient stops, from the specular highlight outwards. */
  colors: [string, string, string];
  /** Inner detail color. */
  detail: string;
  /** Outer bloom color. */
  glow: string;
  /** Bloom strength, 0..1. */
  glowStrength: number;
  pattern: BallPattern;
  /** Gem cost. 0 = owned from the start. */
  price: number;
  blurb: string;
};

export const BALLS: BallSkin[] = [
  {
    id: 'classic',
    name: 'Classic',
    colors: ['#FFFFFF', '#EDF1F7', '#AFB9C8'],
    detail: '#C3CCDA',
    glow: '#FFFFFF',
    glowStrength: 0.28,
    pattern: 'stripes',
    price: 0,
    blurb: 'Where every run begins.',
  },
  {
    id: 'neon',
    name: 'Neon',
    colors: ['#EAFFF4', '#48FFA6', '#0B9E56'],
    detail: '#0B5C34',
    glow: '#48FFA6',
    glowStrength: 0.85,
    pattern: 'ring',
    price: 40,
    blurb: 'Runs hot on pure voltage green.',
  },
  {
    id: 'crystal',
    name: 'Crystal',
    colors: ['#FFFFFF', '#9BE8FF', '#2E9BD6'],
    detail: '#E8FBFF',
    glow: '#9BE8FF',
    glowStrength: 0.6,
    pattern: 'facets',
    price: 90,
    blurb: 'Cut glass that catches the light.',
  },
  {
    id: 'fire',
    name: 'Fire',
    colors: ['#FFF6CF', '#FFB020', '#E0350B'],
    detail: '#FFE9A8',
    glow: '#FF7A18',
    glowStrength: 0.95,
    pattern: 'flame',
    price: 160,
    blurb: 'Leaves scorch marks on the path.',
  },
  {
    id: 'galaxy',
    name: 'Galaxy',
    colors: ['#FFE8FF', '#A16BFF', '#241560'],
    detail: '#FFFFFF',
    glow: '#A16BFF',
    glowStrength: 0.8,
    pattern: 'stars',
    price: 240,
    blurb: 'A pocket universe, rolling.',
  },
  {
    id: 'electric',
    name: 'Electric',
    colors: ['#FFFFFF', '#FFE34D', '#B07A00'],
    detail: '#3A2A00',
    glow: '#FFE34D',
    glowStrength: 1,
    pattern: 'bolt',
    price: 340,
    blurb: 'Ten thousand volts of momentum.',
  },
  {
    id: 'diamond',
    name: 'Diamond',
    colors: ['#FFFFFF', '#DFFAFF', '#8FC6E4'],
    detail: '#FFFFFF',
    glow: '#CFF6FF',
    glowStrength: 0.75,
    pattern: 'facets',
    price: 500,
    blurb: 'The collector’s trophy.',
  },
];

export const DEFAULT_BALL = BALLS[0];

export function ballById(id: string): BallSkin {
  return BALLS.find(b => b.id === id) ?? DEFAULT_BALL;
}
