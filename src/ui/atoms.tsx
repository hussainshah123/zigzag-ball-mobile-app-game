/**
 * Small shared UI pieces. Kept in one file because they are all a few lines and
 * always used together.
 */
import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { PressScale } from './PressScale';
import { font, radius, space, ui } from '../theme/tokens';

/** Frosted panel used for every card and pill. */
export function Panel({
  children,
  style,
  tint,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  tint?: string;
}) {
  return (
    <View style={[styles.panel, tint ? { borderColor: tint } : null, style]}>{children}</View>
  );
}

export function Pill({
  children,
  style,
  tint,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  tint?: string;
}) {
  return (
    <View style={[styles.pill, tint ? { borderColor: tint } : null, style]}>{children}</View>
  );
}

export function GemPill({ count, accent }: { count: number; accent: string }) {
  return (
    <Pill tint={`${accent}55`}>
      <Text style={styles.pillIcon}>💎</Text>
      <Text style={[styles.pillText, { color: accent }]}>{count}</Text>
    </Pill>
  );
}

export function BestPill({ best }: { best: number }) {
  return (
    <Pill>
      <Text style={styles.pillIcon}>🏆</Text>
      <Text style={styles.pillLabel}>BEST</Text>
      <Text style={styles.pillText}>{best}</Text>
    </Pill>
  );
}

/** Big call to action, with an optional idle pulse to draw the eye. */
export function PrimaryButton({
  label,
  onPress,
  accent,
  icon,
  pulse,
  style,
}: {
  label: string;
  onPress: () => void;
  accent: string;
  icon?: string;
  pulse?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const beat = useSharedValue(0);

  React.useEffect(() => {
    if (!pulse) return;
    beat.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 900 }),
        withTiming(0, { duration: 900 }),
      ),
      -1,
      false,
    );
  }, [beat, pulse]);

  const glowStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + beat.value * 0.022 }],
    shadowOpacity: 0.35 + beat.value * 0.35,
  }));

  return (
    <PressScale onPress={onPress} style={style} depth={0.03}>
      <Animated.View
        style={[
          styles.primary,
          { backgroundColor: accent, shadowColor: accent },
          glowStyle,
        ]}
      >
        {icon ? <Text style={styles.primaryIcon}>{icon}</Text> : null}
        <Text style={styles.primaryLabel}>{label}</Text>
      </Animated.View>
    </PressScale>
  );
}

/** Secondary menu row: icon, label, chevron. */
export function MenuRow({
  icon,
  label,
  onPress,
  right,
}: {
  icon: string;
  label: string;
  onPress: () => void;
  right?: React.ReactNode;
}) {
  return (
    <PressScale onPress={onPress} style={styles.menuRowWrap}>
      <View style={styles.menuRow}>
        <Text style={styles.menuIcon}>{icon}</Text>
        <Text style={styles.menuLabel}>{label}</Text>
        <View style={styles.menuRight}>{right}</View>
        <Text style={styles.chevron}>›</Text>
      </View>
    </PressScale>
  );
}

export function ScreenHeader({
  title,
  onBack,
  right,
}: {
  title: string;
  onBack: () => void;
  right?: React.ReactNode;
}) {
  return (
    <View style={styles.header}>
      <PressScale onPress={onBack} style={styles.backBtn}>
        <View style={styles.backInner}>
          <Text style={styles.backIcon}>‹</Text>
        </View>
      </PressScale>
      <Text style={styles.headerTitle}>{title}</Text>
      <View style={styles.headerRight}>{right}</View>
    </View>
  );
}

export function ProgressBar({
  value,
  goal,
  color,
}: {
  value: number;
  goal: number;
  color: string;
}) {
  const pct = Math.max(0, Math.min(1, goal > 0 ? value / goal : 0));
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: color }]} />
    </View>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <Text style={styles.sectionLabel}>{children}</Text>;
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: ui.panel,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: ui.hairline,
    padding: space.lg,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md + 2,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    backgroundColor: ui.panel,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: ui.hairline,
  },
  pillIcon: { fontSize: 13 },
  pillLabel: { ...font.caption, color: ui.textFaint },
  pillText: { ...font.body, fontWeight: '800', color: ui.text },

  primary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
    height: 62,
    borderRadius: radius.xl,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 22,
    elevation: 10,
  },
  primaryIcon: { fontSize: 16, color: '#0B1220' },
  primaryLabel: { ...font.button, color: '#0B1220' },

  menuRowWrap: { width: '100%' },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 58,
    paddingHorizontal: space.lg,
    borderRadius: radius.lg,
    backgroundColor: ui.glass,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: ui.hairline,
  },
  menuIcon: { fontSize: 17, width: 30 },
  menuLabel: { ...font.button, fontSize: 14, color: ui.text, flex: 1 },
  menuRight: { marginRight: space.sm },
  chevron: { fontSize: 26, color: ui.textFaint, marginTop: -4 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingBottom: space.lg,
  },
  backBtn: { width: 44 },
  backInner: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ui.glass,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: ui.hairline,
  },
  backIcon: { fontSize: 30, color: ui.text, marginTop: -6 },
  headerTitle: { ...font.h2, color: ui.text, flex: 1 },
  headerRight: { flexDirection: 'row', alignItems: 'center' },

  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: 3 },

  sectionLabel: {
    ...font.label,
    color: ui.textFaint,
    marginBottom: space.md,
    marginLeft: space.xs,
  },
});
