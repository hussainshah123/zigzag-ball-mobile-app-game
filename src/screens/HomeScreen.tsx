/**
 * Home. Best score and gems up top, the selected ball as the hero, then PLAY and
 * the three sub-screens.
 */
import React, { useCallback, useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { ACHIEVEMENTS, isEarned } from '../data/achievements';
import { ballById } from '../theme/balls';
import { font, space, ui } from '../theme/tokens';
import { themeById } from '../theme/themes';
import { statsOf, useProgress } from '../state/progress';
import { BallVisual } from '../ui/BallVisual';
import { ThemeBackdrop } from '../ui/ThemeBackdrop';
import { BestPill, GemPill, MenuRow, PrimaryButton } from '../ui/atoms';
import type { ScreenProps } from '../navigation/types';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import { bannerUnitId } from '../ads/units';

export function HomeScreen({ navigation }: ScreenProps<'Home'>) {
  const insets = useSafeAreaInsets();
  const { progress } = useProgress();
  const theme = themeById(progress.theme);
  const ball = ballById(progress.ball);

  const stats = statsOf(progress);
  const earned = ACHIEVEMENTS.filter(a => isEarned(a, stats)).length;

  // Stagger the page in so it never pops.
  const enter = useSharedValue(0);
  useEffect(() => {
    enter.value = 0;
    enter.value = withTiming(1, { duration: 460, easing: Easing.out(Easing.cubic) });
  }, [enter]);

  const heroStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ scale: 0.9 + enter.value * 0.1 }],
  }));

  const menuStyle = useAnimatedStyle(() => ({
    opacity: withDelay(90, withTiming(enter.value, { duration: 420 })),
    transform: [{ translateY: (1 - enter.value) * 22 }],
  }));

  const go = useCallback(
    (screen: 'Game' | 'Balls' | 'Achievements' | 'Settings') => () =>
      navigation.navigate(screen),
    [navigation],
  );

  return (
    <View style={styles.root}>
      <ThemeBackdrop theme={theme} />

      <View style={[styles.content, { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.xl }]}>
        <View style={styles.topRow}>
          <BestPill best={progress.best} />
          <GemPill count={progress.gems} accent={theme.accent} />
        </View>

        <Animated.View style={[styles.hero, heroStyle]}>
          <BallVisual skin={ball} size={190} bob spin />
          <Text style={styles.title}>ZIGZAG</Text>
          <Text style={[styles.title, styles.title2, { color: theme.accent }]}>BALL</Text>
          <Text style={styles.tagline}>One tap. Every turn counts.</Text>
        </Animated.View>
        {/* <View style={styles.banner}>
          <BannerAd
            unitId={bannerUnitId()}
            size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
          />
        </View> */}

        <Animated.View style={[styles.menu, menuStyle]}>
          <PrimaryButton
            label="PLAY"
            icon="▶"
            accent={theme.accent}
            pulse
            onPress={go('Game')}
          />
          <MenuRow icon="🎨" label="BALLS" onPress={go('Balls')} right={<Text style={styles.meta}>{progress.owned.length}/7</Text>} />
          <MenuRow
            icon="🏆"
            label="ACHIEVEMENTS"
            onPress={go('Achievements')}
            right={<Text style={styles.meta}>{earned}/{ACHIEVEMENTS.length}</Text>}
          />
          <MenuRow icon="⚙" label="SETTINGS" onPress={go('Settings')} right={<Text style={styles.meta}>{theme.icon}</Text>} />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#04060A' },
  content: { flex: 1, paddingHorizontal: space.xl },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { ...font.title, color: ui.text, lineHeight: 40 },
  title2: { marginTop: -6 },
  tagline: { ...font.caption, color: ui.textDim, marginTop: space.md, letterSpacing: 1 },
  banner: { alignItems: 'center', marginBottom: space.md },
  menu: { gap: space.md },
  meta: { ...font.caption, color: ui.textFaint },
});
