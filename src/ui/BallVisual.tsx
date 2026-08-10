/**
 * A ball skin rendered on its own canvas, for the home screen and the store.
 * Same gradient, pattern and bloom recipe as the playfield ball.
 */
import React, { useEffect, useMemo } from 'react';
import {
  Blur,
  Canvas,
  Circle,
  Group,
  Path,
  RadialGradient,
  Skia,
} from '@shopify/react-native-skia';
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { buildPatternFill, buildPatternStroke } from '../game/ballArt';
import type { BallSkin } from '../theme/balls';

type Props = {
  skin: BallSkin;
  /** Canvas size in px; the ball fills ~62% of it so the bloom has room. */
  size: number;
  /** Keep it slowly rolling. */
  spin?: boolean;
  /** Gentle vertical hover. */
  bob?: boolean;
  glow?: boolean;
};

export function BallVisual({ skin, size, spin = true, bob = false, glow = true }: Props) {
  const R = size * 0.31;
  const cx = size / 2;
  const cy = size / 2;

  const t = useSharedValue(0);

  useEffect(() => {
    t.value = 0;
    t.value = withRepeat(withTiming(1, { duration: 4200, easing: Easing.linear }), -1, false);
  }, [t]);

  const bobY = useDerivedValue(() =>
    bob ? Math.sin(t.value * Math.PI * 2) * size * 0.035 : 0,
  );

  const baseMatrix = useDerivedValue(() => [1, 0, cx, 0, 1, cy + bobY.value, 0, 0, 1]);

  const spinMatrix = useDerivedValue(() => {
    const a = spin ? t.value * Math.PI * 2 : 0;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    return [cos, -sin, cx, sin, cos, cy + bobY.value, 0, 0, 1];
  });

  const clip = useMemo(
    () => Skia.RRectXY(Skia.XYWHRect(-R, -R, R * 2, R * 2), R, R),
    [R],
  );
  const fill = useMemo(() => buildPatternFill(skin.pattern, R), [skin.pattern, R]);
  const stroke = useMemo(() => buildPatternStroke(skin.pattern, R), [skin.pattern, R]);

  const glowColors = useMemo(
    () => [
      `${skin.glow}${alphaHex(0.5 * skin.glowStrength)}`,
      `${skin.glow}${alphaHex(0.14 * skin.glowStrength)}`,
      `${skin.glow}00`,
    ],
    [skin.glow, skin.glowStrength],
  );

  return (
    <Canvas style={{ width: size, height: size }}>
      {glow && (
        <Group matrix={baseMatrix} blendMode="plus">
          <Circle cx={0} cy={0} r={R * 2.1}>
            <RadialGradient
              c={{ x: 0, y: 0 }}
              r={R * 2.1}
              colors={glowColors}
              positions={[0, 0.45, 1]}
            />
          </Circle>
        </Group>
      )}

      {/* contact shadow grounds the ball */}
      <Group matrix={baseMatrix}>
        <Circle cx={0} cy={R * 1.5} r={R * 0.9}>
          <RadialGradient
            c={{ x: 0, y: R * 1.5 }}
            r={R * 0.9}
            colors={['#00000059', '#00000026', '#00000000']}
            positions={[0, 0.5, 1]}
          />
        </Circle>
        <Circle cx={0} cy={0} r={R}>
          <RadialGradient
            c={{ x: -R * 0.34, y: -R * 0.4 }}
            r={R * 1.6}
            colors={skin.colors}
            positions={[0, 0.42, 1]}
          />
        </Circle>
      </Group>

      <Group matrix={spinMatrix} clip={clip}>
        <Path path={fill} color={skin.detail} opacity={0.5} />
        <Path
          path={stroke}
          color={skin.detail}
          style="stroke"
          strokeWidth={R * 0.16}
          strokeCap="round"
          opacity={0.62}
        />
      </Group>

      <Group matrix={baseMatrix}>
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
    </Canvas>
  );
}

function alphaHex(a: number) {
  const v = Math.max(0, Math.min(1, a));
  return Math.round(v * 255)
    .toString(16)
    .padStart(2, '0');
}
