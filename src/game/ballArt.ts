/**
 * Ball surface detail, shared by the playfield and the store previews so a skin
 * looks identical wherever it appears.
 *
 * Patterns are built in local coordinates centred on (0, 0) and clipped to the
 * ball, then spun by the caller's matrix — which is what sells the roll.
 */
import { Skia, type SkPath } from '@shopify/react-native-skia';

import type { BallPattern } from '../theme/balls';

/** Filled detail (stripes, dots, flames…). */
export function buildPatternFill(pattern: BallPattern, R: number): SkPath {
  const p = Skia.Path.Make();
  switch (pattern) {
    case 'stripes':
      p.addRRect(
        Skia.RRectXY(Skia.XYWHRect(-R, -R * 0.42, R * 2, R * 0.24), R * 0.1, R * 0.1),
      );
      p.addRRect(
        Skia.RRectXY(Skia.XYWHRect(-R, R * 0.16, R * 2, R * 0.24), R * 0.1, R * 0.1),
      );
      break;
    case 'dots':
      p.addCircle(-R * 0.4, -R * 0.3, R * 0.15);
      p.addCircle(R * 0.34, -R * 0.44, R * 0.12);
      p.addCircle(R * 0.46, R * 0.24, R * 0.16);
      p.addCircle(-R * 0.22, R * 0.46, R * 0.13);
      p.addCircle(0, 0, R * 0.1);
      break;
    case 'stars':
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        const rad = R * (0.28 + 0.18 * (i % 3));
        p.addCircle(Math.cos(a) * rad, Math.sin(a) * rad, R * (0.06 + 0.03 * (i % 2)));
      }
      break;
    case 'flame':
      for (let i = 0; i < 4; i++) {
        const a = -1.2 + i * 0.7;
        p.addCircle(
          Math.cos(a) * R * 0.46,
          Math.sin(a) * R * 0.46,
          R * (0.2 - i * 0.03),
        );
      }
      break;
    case 'bolt':
      p.moveTo(R * 0.1, -R * 0.72);
      p.lineTo(-R * 0.42, R * 0.06);
      p.lineTo(-R * 0.04, R * 0.06);
      p.lineTo(-R * 0.16, R * 0.72);
      p.lineTo(R * 0.44, -R * 0.1);
      p.lineTo(R * 0.04, -R * 0.1);
      p.close();
      break;
    default:
      break;
  }
  return p;
}

/** Stroked detail (rings, facet lines). */
export function buildPatternStroke(pattern: BallPattern, R: number): SkPath {
  const p = Skia.Path.Make();
  switch (pattern) {
    case 'ring':
      p.addCircle(0, 0, R * 0.6);
      break;
    case 'facets':
      p.moveTo(-R * 0.9, -R * 0.2);
      p.lineTo(R * 0.3, -R * 0.85);
      p.moveTo(-R * 0.55, R * 0.7);
      p.lineTo(R * 0.85, R * 0.05);
      p.moveTo(-R * 0.1, -R * 0.9);
      p.lineTo(R * 0.2, R * 0.88);
      break;
    default:
      break;
  }
  return p;
}
