/**
 * Splash: the ball drops in, the wordmark settles, the loader fills, then we hand
 * off to Home. Timings are tuned so the whole thing reads as one motion.
 */
import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { BallVisual } from '../ui/BallVisual';
import { ThemeBackdrop } from '../ui/ThemeBackdrop';
import { ballById } from '../theme/balls';
import { font, space, ui } from '../theme/tokens';
import { themeById } from '../theme/themes';
import { preloadSfx } from '../audio/sfx';
import { useProgress } from '../state/progress';
import type { ScreenProps } from '../navigation/types';

const HOLD = 1650;

export function SplashScreen({ navigation }: ScreenProps<'Splash'>) {
  const { progress, ready } = useProgress();
  const theme = themeById(progress.theme);
  const ball = ballById(progress.ball);

  const drop = useSharedValue(-160);
  const squash = useSharedValue(1);
  const titleIn = useSharedValue(0);
  const bar = useSharedValue(0);

  useEffect(() => {
    preloadSfx();

    drop.value = withTiming(0, { duration: 620, easing: Easing.bezier(0.36, 0, 0.66, -0.2) });
    // Land, then a single squash-and-settle.
    squash.value = withDelay(
      600,
      withSequence(
        withTiming(0.76, { duration: 90 }),
        withSpring(1, { damping: 7, stiffness: 320 }),
      ),
    );
    titleIn.value = withDelay(700, withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) }));
    bar.value = withDelay(760, withTiming(1, { duration: 820, easing: Easing.inOut(Easing.quad) }));
  }, [bar, drop, squash, titleIn]);

  useEffect(() => {
    // Never leave before storage has been read, so Home paints the real numbers.
    if (!ready) return;
    const id = setTimeout(() => navigation.replace('Home'), HOLD);
    return () => clearTimeout(id);
  }, [navigation, ready]);

  const ballStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: drop.value },
      { scaleY: squash.value },
      { scaleX: 2 - squash.value },
    ],
  }));

  const titleStyle = useAnimatedStyle(() => ({
    opacity: titleIn.value,
    transform: [{ translateY: (1 - titleIn.value) * 18 }],
  }));

  const barStyle = useAnimatedStyle(() => ({ width: `${bar.value * 100}%` }));

  return (
    <View style={styles.root}>
      <ThemeBackdrop theme={theme} />

      <View style={styles.center}>
        <Animated.View style={ballStyle}>
          <BallVisual skin={ball} size={130} spin={false} />
        </Animated.View>

        <Animated.View style={[styles.titleBlock, titleStyle]}>
          <Text style={styles.title}>ZIGZAG</Text>
          <Text style={[styles.title, styles.title2, { color: theme.accent }]}>BALL</Text>
        </Animated.View>
      </View>

      <View style={styles.footer}>
        <View style={styles.track}>
          <Animated.View style={[styles.fill, { backgroundColor: theme.accent }, barStyle]} />
        </View>
        <Text style={styles.loading}>LOADING</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#04060A' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  titleBlock: { alignItems: 'center', marginTop: space.xl },
  title: { ...font.title, color: ui.text, lineHeight: 40 },
  title2: { marginTop: 2 },
  footer: {
    paddingBottom: space.xxxl,
    paddingHorizontal: space.xxxl,
    alignItems: 'center',
    gap: space.md,
  },
  track: {
    width: '100%',
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.14)',
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: 2 },
  loading: { ...font.caption, letterSpacing: 3, color: ui.textFaint },
});
