/**
 * The playfield renderer.
 *
 * Every node's animated props come from `useDerivedValue` worklets that read the
 * game's shared values on the UI thread, so the scene redraws at display rate
 * without a single React render during play.
 *
 * Two tricks keep it cheap:
 *  1. The path is built once per new tile in TILE space and drawn through an
 *     isometric matrix, instead of being rebuilt in screen space every frame.
 *  2. Everything with a variable count (gems, power-ups, particles, trail) is
 *     packed into a fixed number of Skia paths, so the node tree never changes
 *     shape and React stays out of the loop.
 */
import React, { memo, useMemo } from 'react';
import {
  Blur,
  Canvas,
  Circle,
  Fill,
  Group,
  LinearGradient,
  Oval,
  Path,
  RadialGradient,
  Rect,
  Skia,
  type SkPath,
} from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';

import type { BallSkin } from '../theme/balls';
import type { GameTheme } from '../theme/themes';
import {
  BALL_R_K,
  BURST_LIFE,
  BURST_N,
  DEPTH_K,
  ISO,
  IT_DOUBLE,
  IT_GEM,
  IT_MAGNET,
  IT_SHIELD,
  IT_SLOW,
  MAGNET_R,
  PHASE_READY,
  TRAIL_U,
} from './config';
import { buildPatternFill, buildPatternStroke } from './ballArt';
import { clamp, projX, projY, type Item, type PathWindow } from './engine';
import type { GameApi } from './useGame';

/** Diagonal screen distance covered by one tile of travel. */
const DIAG = Math.sqrt(1 + ISO * ISO);

/** `#RRGGBB` + alpha -> `#RRGGBBAA`. */
function withAlpha(hex: string, alpha: number) {
  const a = Math.round(clamp(alpha, 0, 1) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex}${a}`;
}

// ── path building (tile space) ───────────────────────────────────────────────

/**
 * One rounded rect per straight run rather than per tile: runs overlap on their
 * shared corner tile, so the union reads as a continuous slab with no seams.
 */
function buildPathBody(win: PathWindow, w: number): SkPath {
  'worklet';
  const p = Skia.Path.Make();
  const n = win.u.length;
  const m = (1 - w) / 2;
  const r = Math.min(0.16, w * 0.34);

  if (n === 1) {
    const u0 = win.u[0];
    p.addRRect(Skia.RRectXY(Skia.XYWHRect(u0, win.base - u0, 1, 1), r, r));
    return p;
  }

  let i = 0;
  while (i < n - 1) {
    const axis = win.u[i + 1] === win.u[i] + 1 ? 0 : 1;
    let j = i + 1;
    while (j + 1 < n) {
      const nextAxis = win.u[j + 1] === win.u[j] + 1 ? 0 : 1;
      if (nextAxis !== axis) break;
      j += 1;
    }

    const u0 = win.u[i];
    const v0 = win.base + i - u0;
    const uE = win.u[j];
    const vE = win.base + j - uE;

    if (axis === 0) {
      p.addRRect(
        Skia.RRectXY(Skia.XYWHRect(u0, v0 + m, uE + 1 - u0, 1 - 2 * m), r, r),
      );
    } else {
      p.addRRect(
        Skia.RRectXY(Skia.XYWHRect(u0 + m, v0, 1 - 2 * m, vE + 1 - v0), r, r),
      );
    }
    i = j;
  }
  return p;
}

/** Faint inset square on alternating tiles — reads as tiling, not as noise. */
function buildPathChecker(win: PathWindow): SkPath {
  'worklet';
  const p = Skia.Path.Make();
  const inset = 0.3;
  const size = 1 - inset * 2;
  for (let i = 0; i < win.u.length; i++) {
    const k = win.base + i;
    if (k % 2 !== 0) continue;
    const u = win.u[i];
    p.addRRect(
      Skia.RRectXY(Skia.XYWHRect(u + inset, k - u + inset, size, size), 0.07, 0.07),
    );
  }
  return p;
}

/**
 * Magnet pull, computed from distance alone so gems need no per-gem state:
 * the closer a gem is while the magnet runs, the further it slides toward the
 * ball.
 */
function pullToward(
  ix: number,
  iy: number,
  bx: number,
  by: number,
  reach: number,
) {
  'worklet';
  if (reach <= 0) return 0;
  const dx = bx - ix;
  const dy = by - iy;
  const d = Math.sqrt(dx * dx + dy * dy);
  const t = clamp(1 - d / reach, 0, 1);
  return t * t * 0.9;
}

/**
 * Every visible gem as one path, in screen space.
 *
 * `scale` > 1 builds the oversized copy used for additive bloom, and `shine`
 * builds the small top-left facet instead of the full stone — one pass, three
 * uses, so the bob and magnet maths stay in a single place.
 */
function buildGems(
  s: GameApi['state'],
  K: number,
  anchorX: number,
  anchorY: number,
  gemR: number,
  scale: number,
  shine: boolean,
): SkPath {
  'worklet';
  const p = Skia.Path.Make();
  const items = s.items.value;
  const t = s.clock.value;
  const reach = s.magnetT.value > 0 ? MAGNET_R * K * DIAG : 0;
  const bx = s.ballX.value;
  const by = s.ballY.value;
  const tx = anchorX - s.camX.value;
  const ty = anchorY - s.camY.value;
  const r = gemR * scale;

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.taken === 1 || it.type !== IT_GEM) continue;
    let x = projX(it.u + 0.5, it.v + 0.5, K) + tx;
    let y =
      projY(it.u + 0.5, it.v + 0.5, K) +
      ty -
      gemR * 1.5 +
      Math.sin(t * 3 + it.k) * gemR * 0.28;
    const pull = pullToward(x, y, bx, by, reach);
    x += (bx - x) * pull;
    y += (by - y) * pull;

    if (shine) {
      p.moveTo(x, y - r);
      p.lineTo(x - r * 0.74, y);
      p.lineTo(x - r * 0.12, y + r * 0.2);
      p.close();
    } else {
      p.moveTo(x, y - r);
      p.lineTo(x + r * 0.74, y);
      p.lineTo(x, y + r);
      p.lineTo(x - r * 0.74, y);
      p.close();
    }
  }
  return p;
}

/**
 * A soft background blob. A radial gradient rather than a blurred circle: the
 * blur filter would cost a full-screen offscreen pass every frame, and at this
 * softness the two are indistinguishable.
 */
function Blob({
  cx,
  cy,
  r,
  color,
}: {
  cx: number;
  cy: number;
  r: number;
  color: string;
}) {
  return (
    <Circle cx={cx} cy={cy} r={r}>
      <RadialGradient
        c={{ x: cx, y: cy }}
        r={r}
        colors={[withAlpha(color, 0.85), withAlpha(color, 0.35), withAlpha(color, 0)]}
        positions={[0, 0.45, 1]}
      />
    </Circle>
  );
}

// ── the scene ───────────────────────────────────────────────────────────────

type Props = {
  api: GameApi;
  theme: GameTheme;
  ball: BallSkin;
  /** Extra bloom and particle detail. */
  highFx: boolean;
};

export const GameCanvas = memo(function Scene({ api, theme, ball, highFx }: Props) {
  const { state: s, geom } = api;
  const { width, height, K, anchorX, anchorY } = geom;

  const R = K * BALL_R_K;
  const depth = K * DEPTH_K;
  const gemR = K * 0.3;
  const itemR = K * 0.34;
  const trailPx = TRAIL_U * K * DIAG;

  // ── camera matrices ────────────────────────────────────────────────────
  // Tile space -> screen: x = (u - v) * K, y = (u + v) * K * ISO, plus camera.
  const camMatrix = useDerivedValue(() => {
    const tx = anchorX - s.camX.value;
    const ty = anchorY - s.camY.value;
    return [K, -K, tx, K * ISO, K * ISO, ty, 0, 0, 1];
  });

  const slabMatrix = useDerivedValue(() => {
    const tx = anchorX - s.camX.value;
    const ty = anchorY - s.camY.value + depth;
    return [K, -K, tx, K * ISO, K * ISO, ty, 0, 0, 1];
  });

  /** Background drifts at a fraction of camera speed for depth. */
  const parallax = useDerivedValue(() => [
    1,
    0,
    -s.camX.value * 0.1,
    0,
    1,
    -s.camY.value * 0.045,
    0,
    0,
    1,
  ]);

  // ── path (rebuilt only when a tile is added or the width changes) ───────
  const pathBody = useDerivedValue(() => buildPathBody(s.path.value, s.pathW.value));
  const pathChecker = useDerivedValue(() => buildPathChecker(s.path.value));

  // ── gems ───────────────────────────────────────────────────────────────
  const gemBody = useDerivedValue(() => buildGems(s, K, anchorX, anchorY, gemR, 1, false));
  /**
   * Halo, drawn as a rim rather than a bloom: an oversized additive copy showed
   * a hard-edged diamond wherever it crossed from the slab onto the background,
   * and a real blur would cost an offscreen pass spanning every gem on screen.
   */
  const gemRim = useDerivedValue(() =>
    buildGems(s, K, anchorX, anchorY, gemR, 1.16, false),
  );
  /** Top-left facet, so gems read as cut stones rather than flat diamonds. */
  const gemShine = useDerivedValue(() => buildGems(s, K, anchorX, anchorY, gemR, 1, true));

  // ── ball ───────────────────────────────────────────────────────────────
  const ballDrawY = useDerivedValue(() => {
    // Idle hover while waiting for the first tap.
    const bob =
      s.phase.value === PHASE_READY ? Math.sin(s.clock.value * 2.6) * R * 0.3 : 0;
    return s.ballY.value + bob;
  });

  const ballMatrix = useDerivedValue(() => {
    const sc = s.ballScale.value;
    return [sc, 0, s.ballX.value, 0, sc, ballDrawY.value, 0, 0, 1];
  });

  /** Same transform plus roll — only the pattern spins, never the highlight. */
  const ballSpinMatrix = useDerivedValue(() => {
    const sc = s.ballScale.value;
    const a = s.roll.value;
    const cos = Math.cos(a) * sc;
    const sin = Math.sin(a) * sc;
    return [cos, -sin, s.ballX.value, sin, cos, ballDrawY.value, 0, 0, 1];
  });

  const ballOpacity = useDerivedValue(() => s.ballAlpha.value);

  const shadowX = useDerivedValue(() => s.ballX.value - R * 0.95);
  const shadowY = useDerivedValue(() => ballDrawY.value + R * 0.55);
  const shadowOpacity = useDerivedValue(() => {
    // Fades as the ball rises off the slab during the idle hover / fall.
    const lift = (ballDrawY.value - s.ballY.value) / (R * 0.3);
    return clamp(0.3 - lift * 0.06, 0, 0.34) * s.ballAlpha.value;
  });

  const ballClip = useMemo(
    () => Skia.RRectXY(Skia.XYWHRect(-R, -R, R * 2, R * 2), R, R),
    [R],
  );

  const patternFill = useMemo(() => buildPatternFill(ball.pattern, R), [ball.pattern, R]);
  const patternStroke = useMemo(
    () => buildPatternStroke(ball.pattern, R),
    [ball.pattern, R],
  );

  // ── comet trail ────────────────────────────────────────────────────────
  const trailPath = useDerivedValue(() => {
    const p = Skia.Path.Make();
    if (s.phase.value === PHASE_READY) return p;

    const tx = anchorX - s.camX.value;
    const ty = anchorY - s.camY.value;
    const hx = s.ballX.value;
    const hy = ballDrawY.value;

    // Never longer than the distance actually travelled.
    const travelled = (s.bu.value + s.bv.value - 1) * K * DIAG;
    const len = Math.min(trailPx, travelled);
    if (len <= 1) return p;

    const kx = s.turnU.value;
    const kv = s.turnV.value;
    const cx = projX(kx, kv, K) + tx;
    const cy = projY(kx, kv, K) + ty;
    const d1 = Math.sqrt((hx - cx) * (hx - cx) + (hy - cy) * (hy - cy));

    p.moveTo(hx, hy);
    if (d1 >= len) {
      // Still inside the current straight segment.
      const ax = s.axis.value === 0 ? 1 : -1;
      const ux = (ax * K) / (K * DIAG);
      const uy = (K * ISO) / (K * DIAG);
      p.lineTo(hx - ux * len, hy - uy * len);
    } else {
      p.lineTo(cx, cy);
      const rest = len - d1;
      const px = s.prevAxis.value === 0 ? 1 : -1;
      const ux = (px * K) / (K * DIAG);
      const uy = (K * ISO) / (K * DIAG);
      p.lineTo(cx - ux * rest, cy - uy * rest);
    }
    return p;
  });

  const trailHead = useDerivedValue(() => ({ x: s.ballX.value, y: ballDrawY.value }));
  const trailTail = useDerivedValue(() => {
    const pts = trailPath.value.countPoints();
    if (pts === 0) return { x: s.ballX.value, y: ballDrawY.value };
    return trailPath.value.getPoint(pts - 1);
  });

  // ── particles ──────────────────────────────────────────────────────────
  const burstPath = useDerivedValue(() =>
    buildBurst(s.burstT.value, s.burstX.value, s.burstY.value, R * 0.42, highFx),
  );
  const burstOpacity = useDerivedValue(() => {
    const t = s.burstT.value;
    return t < 0 ? 0 : 1 - t / BURST_LIFE;
  });

  const sparkPath = useDerivedValue(() =>
    buildBurst(s.sparkT.value, s.sparkX.value, s.sparkY.value, gemR * 0.3, highFx),
  );
  const sparkOpacity = useDerivedValue(() => {
    const t = s.sparkT.value;
    return t < 0 ? 0 : 1 - t / BURST_LIFE;
  });
  const sparkColor = useDerivedValue(() =>
    s.sparkKind.value === 1 ? theme.accent : '#FFFFFF',
  );

  // ── screen flash (shield save) ─────────────────────────────────────────
  const flashOpacity = useDerivedValue(() => clamp(s.flashT.value * 0.7, 0, 0.5));

  return (
    <Canvas style={{ width, height }} opaque>
      {/* background */}
      <Fill>
        <LinearGradient
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: height }}
          colors={theme.bg}
          positions={[0, 0.55, 1]}
        />
      </Fill>

      {/* parallax depth blobs */}
      <Group matrix={parallax} opacity={0.5}>
        <Blob cx={width * 0.16} cy={height * 0.2} r={width * 0.5} color={theme.deco} />
        <Blob cx={width * 0.92} cy={height * 0.52} r={width * 0.46} color={theme.deco} />
        <Blob cx={width * 0.4} cy={height * 0.92} r={width * 0.4} color={theme.deco} />
      </Group>

      {/* vignette */}
      <Rect x={0} y={0} width={width} height={height}>
        <RadialGradient
          c={{ x: width * 0.5, y: height * 0.42 }}
          r={Math.max(width, height) * 0.78}
          colors={['#00000000', '#00000000', withAlpha('#000000', 0.55)]}
          positions={[0, 0.55, 1]}
        />
      </Rect>

      {/* path: extruded side, then top face */}
      <Group matrix={slabMatrix}>
        <Path path={pathBody} color={theme.pathSide} />
      </Group>
      <Group matrix={camMatrix}>
        <Path path={pathBody} color={theme.pathTop} />
        <Path path={pathChecker} color={theme.pathTile} opacity={0.14} />
        <Path
          path={pathBody}
          color={theme.pathEdge}
          style="stroke"
          strokeWidth={0.035}
          opacity={0.42}
        />
      </Group>

      {/* ball shadow, on the slab */}
      <Oval
        x={shadowX}
        y={shadowY}
        width={R * 1.9}
        height={R * 0.7}
        color="#000000"
        opacity={shadowOpacity}
      />

      {/* comet trail */}
      <Path
        path={trailPath}
        style="stroke"
        strokeWidth={R * 1.2}
        strokeCap="round"
        strokeJoin="round"
        opacity={0.62}
      >
        <LinearGradient
          start={trailTail}
          end={trailHead}
          colors={[withAlpha(ball.glow, 0), withAlpha(ball.glow, 0.75)]}
        />
      </Path>

      {/* gems */}
      <Path
        path={gemRim}
        color="#FFFFFF"
        style="stroke"
        strokeWidth={K * 0.045}
        strokeJoin="round"
        opacity={0.42}
      />
      <Path path={gemBody} color={theme.accent} />
      <Path path={gemShine} color="#FFFFFF" opacity={0.55} />

      {/* power-ups */}
      <PowerUps state={s} geom={geom} r={itemR} />

      {/* ball */}
      <Group opacity={ballOpacity}>
        {highFx && (
          <Group matrix={ballMatrix} blendMode="plus">
            <Circle cx={0} cy={0} r={R * 2.3}>
              <RadialGradient
                c={{ x: 0, y: 0 }}
                r={R * 2.3}
                colors={[
                  withAlpha(ball.glow, 0.55 * ball.glowStrength),
                  withAlpha(ball.glow, 0.16 * ball.glowStrength),
                  withAlpha(ball.glow, 0),
                ]}
                positions={[0, 0.45, 1]}
              />
            </Circle>
          </Group>
        )}

        <Group matrix={ballMatrix}>
          <Circle cx={0} cy={0} r={R}>
            <RadialGradient
              c={{ x: -R * 0.34, y: -R * 0.4 }}
              r={R * 1.6}
              colors={ball.colors}
              positions={[0, 0.42, 1]}
            />
          </Circle>
        </Group>

        <Group matrix={ballSpinMatrix} clip={ballClip}>
          <Path path={patternFill} color={ball.detail} opacity={0.5} />
          <Path
            path={patternStroke}
            color={ball.detail}
            style="stroke"
            strokeWidth={R * 0.16}
            strokeCap="round"
            opacity={0.62}
          />
        </Group>

        <Group matrix={ballMatrix}>
          {/* specular highlight + rim light */}
          <Circle cx={-R * 0.3} cy={-R * 0.36} r={R * 0.3} color="#FFFFFF" opacity={0.75}>
            <Blur blur={R * 0.18} />
          </Circle>
          <Circle
            cx={0}
            cy={0}
            r={R * 0.95}
            color="#FFFFFF"
            style="stroke"
            strokeWidth={R * 0.09}
            opacity={0.18}
          />
        </Group>
      </Group>

      {/* particles */}
      <Path path={sparkPath} color={sparkColor} opacity={sparkOpacity} />
      <Path path={burstPath} color={ball.glow} opacity={burstOpacity} />

      {/* shield-save flash */}
      <Fill color="#FFFFFF" opacity={flashOpacity} />
    </Canvas>
  );
});

// ── power-ups ───────────────────────────────────────────────────────────────

type LayerProps = {
  state: GameApi['state'];
  geom: GameApi['geom'];
  /** Orb radius in px. */
  r: number;
};

/** Orb colour per type — used for the ring and the icon, never the fill. */
const POWER_COLORS: Record<number, string> = {
  [IT_SHIELD]: '#6FE3FF',
  [IT_MAGNET]: '#FF9AD5',
  [IT_SLOW]: '#8CFF7A',
  [IT_DOUBLE]: '#FFD166',
};

const POWER_TYPES = [IT_SHIELD, IT_MAGNET, IT_SLOW, IT_DOUBLE];

/**
 * Power-ups: a dark orb with a coloured ring and a white icon.
 *
 * The fill is deliberately theme-independent. A tinted fill disappears against
 * whichever theme shares its hue — a light-green orb is invisible on the grass
 * path — whereas a dark orb reads against every path colour in the game, and the
 * type colour survives on the ring where it always has dark behind it.
 */
function PowerUps({ state: s, geom, r }: LayerProps) {
  const { K, anchorX, anchorY } = geom;

  /** Screen position of an orb, including its idle bob. */
  const place = (it: Item, tx: number, ty: number, t: number) => {
    'worklet';
    return {
      x: projX(it.u + 0.5, it.v + 0.5, K) + tx,
      y:
        projY(it.u + 0.5, it.v + 0.5, K) +
        ty -
        r * 1.4 +
        Math.sin(t * 2.6 + it.k) * r * 0.2,
    };
  };

  /** Circles for every live power-up, optionally filtered to one type. */
  const circles = (scale: number, only: number) => {
    'worklet';
    const p = Skia.Path.Make();
    const items = s.items.value;
    const t = s.clock.value;
    const tx = anchorX - s.camX.value;
    const ty = anchorY - s.camY.value;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.taken === 1 || it.type === IT_GEM) continue;
      if (only >= 0 && it.type !== only) continue;
      const at = place(it, tx, ty, t);
      p.addCircle(at.x, at.y, r * scale);
    }
    return p;
  };

  const bodies = useDerivedValue(() => circles(1, -1));
  const ringShield = useDerivedValue(() => circles(0.86, IT_SHIELD));
  const ringMagnet = useDerivedValue(() => circles(0.86, IT_MAGNET));
  const ringSlow = useDerivedValue(() => circles(0.86, IT_SLOW));
  const ringDouble = useDerivedValue(() => circles(0.86, IT_DOUBLE));
  const rings = [ringShield, ringMagnet, ringSlow, ringDouble];

  const glyphs = useDerivedValue(() => {
    const p = Skia.Path.Make();
    const items = s.items.value;
    const t = s.clock.value;
    const tx = anchorX - s.camX.value;
    const ty = anchorY - s.camY.value;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.taken === 1 || it.type === IT_GEM) continue;
      const at = place(it, tx, ty, t);
      const x = at.x;
      const y = at.y;
      const g = r * 0.5;

      if (it.type === IT_SHIELD) {
        p.moveTo(x, y - g);
        p.lineTo(x + g * 0.72, y - g * 0.5);
        p.lineTo(x + g * 0.72, y + g * 0.16);
        p.lineTo(x, y + g);
        p.lineTo(x - g * 0.72, y + g * 0.16);
        p.lineTo(x - g * 0.72, y - g * 0.5);
        p.close();
      } else if (it.type === IT_MAGNET) {
        p.addArc(Skia.XYWHRect(x - g * 0.7, y - g * 0.9, g * 1.4, g * 1.4), 180, 180);
        p.moveTo(x - g * 0.7, y - g * 0.2);
        p.lineTo(x - g * 0.7, y + g * 0.75);
        p.moveTo(x + g * 0.7, y - g * 0.2);
        p.lineTo(x + g * 0.7, y + g * 0.75);
      } else if (it.type === IT_SLOW) {
        p.addCircle(x, y, g * 0.82);
        p.moveTo(x, y);
        p.lineTo(x, y - g * 0.48);
        p.moveTo(x, y);
        p.lineTo(x + g * 0.36, y);
      } else {
        p.moveTo(x - g * 0.66, y - g * 0.58);
        p.lineTo(x - g * 0.06, y);
        p.lineTo(x - g * 0.66, y + g * 0.58);
        p.moveTo(x + g * 0.12, y - g * 0.58);
        p.lineTo(x + g * 0.72, y);
        p.lineTo(x + g * 0.12, y + g * 0.58);
      }
    }
    return p;
  });

  return (
    <>
      <Path path={bodies} color="#0A0F18" opacity={0.9} />
      {POWER_TYPES.map((type, i) => (
        <Path
          key={type}
          path={rings[i]}
          color={POWER_COLORS[type]}
          style="stroke"
          strokeWidth={r * 0.17}
        />
      ))}
      <Path
        path={glyphs}
        color="#FFFFFF"
        style="stroke"
        strokeWidth={r * 0.15}
        strokeCap="round"
        strokeJoin="round"
        opacity={0.95}
      />
    </>
  );
}

// ── particles ───────────────────────────────────────────────────────────────

/**
 * Particles are derived from spawn time alone — position, size and spread are
 * all functions of `t` and the particle index, so a burst needs four numbers of
 * state instead of an array of live particles.
 */
function buildBurst(
  t: number,
  ox: number,
  oy: number,
  size: number,
  highFx: boolean,
): SkPath {
  'worklet';
  const p = Skia.Path.Make();
  if (t < 0) return p;
  const life = BURST_LIFE;
  const prog = clamp(t / life, 0, 1);
  const n = highFx ? BURST_N : Math.round(BURST_N * 0.55);

  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + 0.6;
    const sp = 150 + (i % 5) * 48;
    const drag = 1 - 0.4 * prog;
    const x = ox + Math.cos(a) * sp * t * drag;
    const y = oy + Math.sin(a) * sp * t * drag + 520 * t * t;
    const r = size * (1 - prog) * (0.55 + 0.45 * ((i % 3) / 2));
    if (r > 0.4) p.addCircle(x, y, r);
  }
  return p;
}
