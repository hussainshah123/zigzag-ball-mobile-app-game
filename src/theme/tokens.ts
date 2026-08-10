/**
 * Design tokens. Every screen pulls spacing / radii / type from here so the UI
 * stays on a single 4pt rhythm and reads as one product.
 */

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
} as const;

export const font = {
  /** Display numbers / score. Tabular-ish, tight. */
  display: {
    fontSize: 56,
    fontWeight: '800' as const,
    letterSpacing: -1.5,
  },
  title: {
    fontSize: 34,
    fontWeight: '800' as const,
    letterSpacing: 4,
  },
  h2: {
    fontSize: 22,
    fontWeight: '700' as const,
    letterSpacing: 0.4,
  },
  button: {
    fontSize: 17,
    fontWeight: '700' as const,
    letterSpacing: 1.6,
  },
  body: {
    fontSize: 15,
    fontWeight: '500' as const,
    letterSpacing: 0.2,
  },
  label: {
    fontSize: 12,
    fontWeight: '700' as const,
    letterSpacing: 1.8,
  },
  caption: {
    fontSize: 11,
    fontWeight: '600' as const,
    letterSpacing: 0.6,
  },
} as const;

/** Neutral surface colors shared by every theme (glass panels over the scene). */
export const ui = {
  text: '#FFFFFF',
  textDim: 'rgba(255,255,255,0.62)',
  textFaint: 'rgba(255,255,255,0.38)',
  panel: 'rgba(12,14,22,0.72)',
  panelSolid: '#0D1018',
  glass: 'rgba(255,255,255,0.08)',
  glassStrong: 'rgba(255,255,255,0.14)',
  hairline: 'rgba(255,255,255,0.12)',
  scrim: 'rgba(4,6,10,0.78)',
  danger: '#FF6B6B',
  gold: '#FFD166',
} as const;

/** Motion. One easing vocabulary keeps transitions feeling like one app. */
export const motion = {
  fast: 160,
  base: 260,
  slow: 420,
  screen: 320,
} as const;
