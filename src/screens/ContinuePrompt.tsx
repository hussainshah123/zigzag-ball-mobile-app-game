/**
 * "Continue?" card — offered once per run, before the run is committed.
 *
 * Nothing is written to progress until the player answers, so continuing keeps
 * one single run rather than recording two.
 */
import React, { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { clamp } from '../game/engine';
import { PressScale } from '../ui/PressScale';
import { font, radius, space, ui } from '../theme/tokens';

type Props = {
  score: number;
  accent: string;
  busy: boolean;
  notice: string | null;
  onWatch: () => void;
  onDecline: () => void;
};

export function ContinuePrompt({
  score,
  accent,
  busy,
  notice,
  onWatch,
  onDecline,
}: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const enter = useSharedValue(0);

  const metrics = useMemo(() => {
    const shortEdge = Math.min(width, height);
    const gutter = Math.max(space.xl, insets.left, insets.right);
    return {
      cardWidth: Math.min(width - gutter * 2, 420),
      maxCardHeight: height - insets.top - insets.bottom - space.xl * 2,
      pad: Math.round(clamp(shortEdge * 0.06, 18, 30)),
      scoreSize: Math.round(clamp(shortEdge * 0.13, 34, 58)),
      buttonHeight: Math.round(clamp(shortEdge * 0.14, 46, 58)),
      gap: Math.round(clamp(shortEdge * 0.035, 10, 18)),
    };
  }, [height, insets.bottom, insets.left, insets.right, insets.top, width]);

  useEffect(() => {
    enter.value = withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) });
  }, [enter]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: enter.value }));
  const cardStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [
      { scale: 0.92 + enter.value * 0.08 },
      { translateY: (1 - enter.value) * 24 },
    ],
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
            padding: metrics.pad,
          },
        ]}
      >
        <Text style={styles.heading}>CONTINUE?</Text>

        <View style={[styles.scoreBlock, { marginTop: metrics.gap }]}>
          <Text style={styles.scoreLabel}>SCORE</Text>
          <Text
            style={[
              styles.score,
              { fontSize: metrics.scoreSize, lineHeight: metrics.scoreSize * 1.1 },
            ]}
          >
            {score}
          </Text>
        </View>

        <Text style={styles.body}>
          Keep this run going from where you fell, with a shield.
        </Text>

        {notice ? <Text style={styles.notice}>{notice}</Text> : null}

        <View style={[styles.actions, { gap: metrics.gap, marginTop: metrics.gap }]}>
          <PressScale onPress={onWatch} style={styles.flex} disabled={busy} silent>
            <View
              style={[
                styles.button,
                { height: metrics.buttonHeight, backgroundColor: accent, shadowColor: accent },
              ]}
            >
              <Text style={styles.watchText} numberOfLines={1}>
                {busy ? 'LOADING…' : '🎬 CONTINUE'}
              </Text>
            </View>
          </PressScale>

          <PressScale onPress={onDecline} style={styles.flex} disabled={busy}>
            <View style={[styles.button, styles.ghost, { height: metrics.buttonHeight }]}>
              <Text style={styles.ghostText} numberOfLines={1}>
                NO THANKS
              </Text>
            </View>
          </PressScale>
        </View>
      </Animated.View>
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
  heading: { ...font.label, fontSize: 13, color: ui.textDim },
  scoreBlock: { alignItems: 'center' },
  scoreLabel: { ...font.caption, color: ui.textFaint, letterSpacing: 2 },
  score: { ...font.display, color: ui.text, marginTop: 2, textAlign: 'center' },
  body: {
    ...font.caption,
    color: ui.textDim,
    textAlign: 'center',
    marginTop: space.md,
  },
  notice: { ...font.caption, color: ui.textFaint, marginTop: space.sm },
  actions: { flexDirection: 'row', alignSelf: 'stretch' },
  flex: { flex: 1 },
  button: {
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.sm,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
    shadowOpacity: 0.35,
    elevation: 8,
  },
  watchText: { ...font.button, color: '#0B1220' },
  ghost: {
    backgroundColor: ui.glass,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: ui.hairline,
    shadowOpacity: 0,
    elevation: 0,
  },
  ghostText: { ...font.button, color: ui.text },
});
