/**
 * The menu background: the same gradient and floating blobs as the playfield, so
 * moving between menus and a run feels like one continuous world.
 *
 * The drift runs on the UI thread and the canvas is `opaque`, which lets Skia
 * skip blending the whole surface.
 */
import React, { useEffect } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import {
  Canvas,
  Circle,
  Fill,
  Group,
  LinearGradient,
  RadialGradient,
  Rect,
} from '@shopify/react-native-skia';
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import type { GameTheme } from '../theme/themes';

export function ThemeBackdrop({ theme }: { theme: GameTheme }) {
  const { width, height } = useWindowDimensions();
  const drift = useSharedValue(0);

  useEffect(() => {
    drift.value = 0;
    drift.value = withRepeat(
      withTiming(1, { duration: 14000, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
  }, [drift]);

  const blobA = useDerivedValue(() => [
    1,
    0,
    drift.value * 26 - 13,
    0,
    1,
    drift.value * -34 + 17,
    0,
    0,
    1,
  ]);

  const blobB = useDerivedValue(() => [
    1,
    0,
    drift.value * -30 + 15,
    0,
    1,
    drift.value * 24 - 12,
    0,
    0,
    1,
  ]);

  return (
    <Canvas style={[StyleSheet.absoluteFill, { width, height }]} opaque>
      <Fill>
        <LinearGradient
          start={{ x: 0, y: 0 }}
          end={{ x: width * 0.4, y: height }}
          colors={theme.bg}
          positions={[0, 0.55, 1]}
        />
      </Fill>

      <Group opacity={0.6}>
        <Group matrix={blobA}>
          <Blob cx={width * 0.2} cy={height * 0.18} r={width * 0.6} color={theme.deco} />
        </Group>
        <Group matrix={blobB}>
          <Blob cx={width * 0.9} cy={height * 0.66} r={width * 0.52} color={theme.deco} />
        </Group>
      </Group>

      {/* vignette keeps text legible over the blobs */}
      <Rect x={0} y={0} width={width} height={height}>
        <RadialGradient
          c={{ x: width * 0.5, y: height * 0.4 }}
          r={Math.max(width, height) * 0.8}
          colors={['#00000000', '#00000033', '#000000A6']}
          positions={[0, 0.6, 1]}
        />
      </Rect>
    </Canvas>
  );
}

/**
 * Soft blob via a radial gradient. A blur filter here would force a
 * full-screen offscreen pass on every drift frame for no visible gain.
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
        colors={[`${color}D9`, `${color}59`, `${color}00`]}
        positions={[0, 0.45, 1]}
      />
    </Circle>
  );
}
