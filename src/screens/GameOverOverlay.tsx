/**
 * Game over card. Mounts only after the fall animation finishes, so the numbers
 * land at the same moment the scene settles.
 */
import React, { useEffect, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { clamp } from '../game/engine';
import type { RunSummary } from '../state/progress';
import { PressScale } from '../ui/PressScale';
import { font, radius, space, ui } from '../theme/tokens';

type Props = {
  summary: RunSummary;
  accent: string;
  onRetry: () => void;
  onHome: () => void;
};

export function GameOverOverlay({ summary, accent, onRetry, onHome }: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const enter = useSharedValue(0);
  const record = useSharedValue(0);

  /**
   * Everything is derived from the live window rather than fixed: a 4.7" phone,
   * a notched phone in landscape and a 13" tablet all get the same proportions,
   * and the card can never grow past the safe area.
   */
  const metrics = useMemo(() => {
    const shortEdge = Math.min(width, height);
    const gutter = Math.max(space.xl, insets.left, insets.right);
    return {
      // Grow with the screen, but stop before it looks like a full-page sheet.
      cardWidth: Math.min(width - gutter * 2, 420),
      maxCardHeight: height - insets.top - insets.bottom - space.xl * 2,
      pad: Math.round(clamp(shortEdge * 0.06, 18, 30)),
      scoreSize: Math.round(clamp(shortEdge * 0.15, 40, 68)),
      buttonHeight: Math.round(clamp(shortEdge * 0.14, 46, 58)),
      gap: Math.round(clamp(shortEdge * 0.035, 10, 18)),
    };
  }, [height, insets.bottom, insets.left, insets.right, insets.top, width]);

  useEffect(() => {
    enter.value = withTiming(1, { duration: 300, easing: Easing.out(Easing.cubic) });
    if (summary.isRecord) {
      record.value = withDelay(220, withSpring(1, { damping: 9, stiffness: 260 }));
    }
  }, [enter, record, summary.isRecord]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: enter.value }));

  const cardStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [
      { scale: 0.92 + enter.value * 0.08 },
      { translateY: (1 - enter.value) * 26 },
    ],
  }));

  const recordStyle = useAnimatedStyle(() => ({
    opacity: record.value,
    transform: [{ scale: 0.6 + record.value * 0.4 }, { rotate: `${-3 + record.value * 3}deg` }],
  }));

  return (
    <View style={styles.root} pointerEvents="box-none">
      <Animated.View style={[styles.scrim, scrimStyle]} pointerEvents="none" />

      <Animated.View
        style={[
          styles.card,
          cardStyle,
          {
            width: metrics.cardWidth,
            maxHeight: metrics.maxCardHeight,
            paddingHorizontal: metrics.pad,
            paddingTop: metrics.pad + space.sm,
            paddingBottom: metrics.pad,
          },
        ]}
      >
        {summary.isRecord && (
          <Animated.View style={[styles.recordBadge, { backgroundColor: accent }, recordStyle]}>
            <Text style={styles.recordText}>🎉 NEW HIGH SCORE!</Text>
          </Animated.View>
        )}

        {/* Scrolls only if the content cannot fit — short screens and large
            text settings, rather than clipping the buttons off the card. */}
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          bounces={false}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.heading}>GAME OVER</Text>

          <View style={[styles.scoreBlock, { marginTop: metrics.gap }]}>
            <Text style={styles.scoreLabel}>SCORE</Text>
            <Text
              style={[styles.score, { fontSize: metrics.scoreSize, lineHeight: metrics.scoreSize * 1.1 }]}
            >
              {summary.score}
            </Text>
          </View>

          <View style={[styles.statsRow, { marginTop: metrics.gap }]}>
            <Stat label="BEST" value={`${summary.best}`} />
            <View style={styles.divider} />
            <Stat label="GEMS" value={`+${summary.gems}`} tint={accent} icon="💎" />
          </View>

          {summary.bonus > 0 && (
            <View style={[styles.bonus, { borderColor: `${accent}55`, marginTop: metrics.gap }]}>
              <Text style={[styles.bonusTitle, { color: accent }]}>
                +{summary.bonus} 💎 achievement bonus
              </Text>
              {summary.earned.slice(0, 3).map(a => (
                <Text key={a.id} style={styles.bonusRow}>
                  {a.icon}  {a.name}
                </Text>
              ))}
              {summary.earned.length > 3 && (
                <Text style={styles.bonusRow}>+{summary.earned.length - 3} more</Text>
              )}
            </View>
          )}

          {summary.themes.length > 0 && (
            <Text style={[styles.themeUnlock, { color: accent }]}>
              🌍 New theme unlocked — check Settings
            </Text>
          )}
        </ScrollView>

        <View style={[styles.actions, { gap: metrics.gap, marginTop: metrics.gap }]}>
          <PressScale onPress={onRetry} style={styles.actionFlex}>
            <View
              style={[
                styles.button,
                styles.retry,
                { height: metrics.buttonHeight, backgroundColor: accent, shadowColor: accent },
              ]}
            >
              <Text style={styles.retryText} numberOfLines={1}>
                RETRY
              </Text>
            </View>
          </PressScale>
          <PressScale onPress={onHome} style={styles.actionFlex}>
            <View style={[styles.button, styles.home, { height: metrics.buttonHeight }]}>
              <Text style={styles.homeText} numberOfLines={1}>
                HOME
              </Text>
            </View>
          </PressScale>
        </View>
      </Animated.View>
    </View>
  );
}

function Stat({
  label,
  value,
  tint,
  icon,
}: {
  label: string;
  value: string;
  tint?: string;
  icon?: string;
}) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <View style={styles.statValueRow}>
        {icon ? <Text style={styles.statIcon}>{icon}</Text> : null}
        <Text style={[styles.statValue, tint ? { color: tint } : null]}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: ui.scrim },
  card: {
    borderRadius: radius.xl,
    backgroundColor: 'rgba(14,17,26,0.96)',
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: ui.hairline,
    alignItems: 'center',
  },
  scroll: { alignSelf: 'stretch', flexGrow: 0 },
  scrollContent: { alignItems: 'center' },
  recordBadge: {
    position: 'absolute',
    top: -18,
    paddingHorizontal: space.lg,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  recordText: { ...font.caption, fontWeight: '800', color: '#0B1220', letterSpacing: 0.6 },
  heading: { ...font.label, fontSize: 13, color: ui.textDim },
  scoreBlock: { alignItems: 'center' },
  scoreLabel: { ...font.caption, color: ui.textFaint, letterSpacing: 2 },
  score: { ...font.display, color: ui.text, marginTop: 2, textAlign: 'center' },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
  },
  stat: { flex: 1, alignItems: 'center', gap: 4 },
  statLabel: { ...font.caption, color: ui.textFaint, letterSpacing: 2 },
  statValueRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statIcon: { fontSize: 13 },
  statValue: { ...font.h2, color: ui.text },
  divider: { width: StyleSheet.hairlineWidth * 2, height: 34, backgroundColor: ui.hairline },
  bonus: {
    alignSelf: 'stretch',
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth * 2,
    padding: space.md,
    gap: 4,
  },
  bonusTitle: { ...font.caption, fontWeight: '800' },
  bonusRow: { ...font.caption, color: ui.textDim },
  themeUnlock: { ...font.caption, marginTop: space.md },
  actions: { flexDirection: 'row', alignSelf: 'stretch' },
  actionFlex: { flex: 1 },
  button: {
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.sm,
  },
  retry: {
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
    shadowOpacity: 0.4,
    elevation: 8,
  },
  retryText: { ...font.button, color: '#0B1220' },
  home: {
    backgroundColor: ui.glass,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: ui.hairline,
  },
  homeText: { ...font.button, color: ui.text },
});
