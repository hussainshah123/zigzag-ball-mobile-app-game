/**
 * In-run HUD.
 *
 * The power-up chips and the start hint are driven straight off shared values via
 * animated styles, so they cost zero React renders. Only the score and gem
 * numbers cross to the JS thread, and only when the integer actually changes —
 * roughly five times a second at full speed.
 */
import React, { memo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { PHASE_PLAY, PHASE_READY, T_DOUBLE, T_MAGNET, T_SLOW } from './config';
import type { GameState } from './useGame';
import { font, radius, space, ui } from '../theme/tokens';

type Props = {
  state: GameState;
  accent: string;
  top: number;
};

export const GameHud = memo(function Hud({ state: s, accent, top }: Props) {
  const [score, setScore] = useState(0);
  const [gems, setGems] = useState(0);

  useAnimatedReaction(
    () => s.score.value,
    (cur, prev) => {
      if (cur !== prev) scheduleOnRN(setScore, cur);
    },
  );

  useAnimatedReaction(
    () => s.gemsRun.value,
    (cur, prev) => {
      if (cur !== prev) scheduleOnRN(setGems, cur);
    },
  );

  const hintStyle = useAnimatedStyle(() => {
    const visible = s.phase.value === PHASE_READY;
    const pulse = 0.72 + Math.sin(s.clock.value * 3.4) * 0.28;
    return {
      opacity: withTiming(visible ? pulse : 0, { duration: visible ? 60 : 240 }),
      transform: [{ translateY: withTiming(visible ? 0 : 12, { duration: 240 }) }],
    };
  });

  const fadeInPlay = useAnimatedStyle(() => ({
    opacity: withTiming(s.phase.value === PHASE_READY ? 0.35 : 1, { duration: 260 }),
  }));

  return (
    <View style={[styles.root, { paddingTop: top + space.md }]} pointerEvents="none">
      <View style={styles.topRow}>
        <Animated.View style={fadeInPlay}>
          <Text style={styles.scoreLabel}>SCORE</Text>
          <Text style={styles.score}>{score}</Text>
        </Animated.View>

        <View style={styles.right}>
          <View style={styles.gemBox}>
            <Text style={styles.gemIcon}>💎</Text>
            <Text style={[styles.gemCount, { color: accent }]}>{gems}</Text>
          </View>

          <View style={styles.chips}>
            <ShieldChip state={s} />
            <TimerChip state={s} which="magnet" icon="🧲" color="#FF7BC5" total={T_MAGNET} />
            <TimerChip state={s} which="slow" icon="🐢" color="#9BFF8A" total={T_SLOW} />
            <TimerChip state={s} which="double" icon="✨" color="#FFD166" total={T_DOUBLE} />
          </View>
        </View>
      </View>

      <Animated.View style={[styles.hint, hintStyle]}>
        <Text style={styles.hintTitle}>TAP TO START</Text>
        <Text style={styles.hintBody}>Every tap turns the ball</Text>
      </Animated.View>
    </View>
  );
});

/** Lit while a shield is banked. */
function ShieldChip({ state: s }: { state: GameState }) {
  const style = useAnimatedStyle(() => {
    const on = s.shield.value === 1;
    return {
      opacity: withTiming(on ? 1 : 0, { duration: 180 }),
      transform: [{ scale: withTiming(on ? 1 : 0.6, { duration: 180 }) }],
    };
  });

  return (
    <Animated.View style={[styles.chip, styles.shieldChip, style]}>
      <Text style={styles.chipIcon}>🛡</Text>
      <View style={styles.chipTrack}>
        <View style={[styles.chipFill, styles.shieldFill]} />
      </View>
    </Animated.View>
  );
}

/** Countdown chip for the timed power-ups. */
function TimerChip({
  state: s,
  which,
  icon,
  color,
  total,
}: {
  state: GameState;
  which: 'magnet' | 'slow' | 'double';
  icon: string;
  color: string;
  total: number;
}) {
  const wrapStyle = useAnimatedStyle(() => {
    const t =
      which === 'magnet'
        ? s.magnetT.value
        : which === 'slow'
        ? s.slowT.value
        : s.dblT.value;
    const on = t > 0 && s.phase.value === PHASE_PLAY;
    return {
      opacity: withTiming(on ? 1 : 0, { duration: 180 }),
      transform: [{ scale: withTiming(on ? 1 : 0.6, { duration: 180 }) }],
    };
  });

  const fillStyle = useAnimatedStyle(() => {
    const t =
      which === 'magnet'
        ? s.magnetT.value
        : which === 'slow'
        ? s.slowT.value
        : s.dblT.value;
    return { width: `${Math.max(0, Math.min(1, t / total)) * 100}%` };
  });

  return (
    <Animated.View style={[styles.chip, { borderColor: `${color}88` }, wrapStyle]}>
      <Text style={styles.chipIcon}>{icon}</Text>
      <View style={styles.chipTrack}>
        <Animated.View style={[styles.chipFill, { backgroundColor: color }, fillStyle]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    paddingHorizontal: space.xl,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  scoreLabel: {
    ...font.label,
    color: 'rgba(255,255,255,0.5)',
    marginBottom: 2,
  },
  score: {
    fontSize: 46,
    fontWeight: '800',
    letterSpacing: -1.5,
    color: ui.text,
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 8,
  },
  right: { alignItems: 'flex-end', gap: space.md },
  gemBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(8,10,16,0.55)',
  },
  gemIcon: { fontSize: 13 },
  gemCount: { ...font.body, fontWeight: '800' },

  chips: { gap: space.sm, alignItems: 'flex-end' },
  chip: {
    width: 62,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 5,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(8,10,16,0.6)',
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  shieldChip: { borderColor: '#6FE3FF88' },
  shieldFill: { width: '100%', backgroundColor: '#6FE3FF' },
  chipIcon: { fontSize: 13 },
  chipTrack: {
    width: 42,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.16)',
    overflow: 'hidden',
  },
  chipFill: { height: '100%', borderRadius: 2 },

  hint: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 96,
    alignItems: 'center',
  },
  hintTitle: {
    ...font.button,
    fontSize: 15,
    color: ui.text,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  hintBody: {
    ...font.caption,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 6,
  },
});
