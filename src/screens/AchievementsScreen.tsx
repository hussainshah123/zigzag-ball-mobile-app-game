/**
 * Achievements. Rewards are paid automatically at the end of a run; the claim
 * button here catches anything earned outside one (buying a ball, for instance).
 */
import React, { useCallback } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { playSfx } from '../audio/sfx';
import { ACHIEVEMENTS, isEarned, pendingRewards, type Achievement } from '../data/achievements';
import { font, radius, space, ui } from '../theme/tokens';
import { themeById } from '../theme/themes';
import { statsOf, useProgress } from '../state/progress';
import { ThemeBackdrop } from '../ui/ThemeBackdrop';
import { GemPill, ProgressBar, ScreenHeader } from '../ui/atoms';
import { PressScale } from '../ui/PressScale';
import type { ScreenProps } from '../navigation/types';

export function AchievementsScreen({ navigation }: ScreenProps<'Achievements'>) {
  const insets = useSafeAreaInsets();
  const { progress, claimAll } = useProgress();
  const theme = themeById(progress.theme);
  const stats = statsOf(progress);

  const pending = pendingRewards(stats, progress.claimed);
  const pendingGems = pending.reduce((sum, a) => sum + a.reward, 0);
  const earnedCount = ACHIEVEMENTS.filter(a => isEarned(a, stats)).length;

  const claim = useCallback(() => {
    if (claimAll() > 0) playSfx('unlock');
  }, [claimAll]);

  return (
    <View style={styles.root}>
      <ThemeBackdrop theme={theme} />
      <View style={{ paddingTop: insets.top + space.md }}>
        <ScreenHeader
          title="ACHIEVEMENTS"
          onBack={navigation.goBack}
          right={<GemPill count={progress.gems} accent={theme.accent} />}
        />
      </View>

      <ScrollView
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + space.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.summary}>
          <Text style={styles.summaryValue}>
            {earnedCount}
            <Text style={styles.summaryTotal}> / {ACHIEVEMENTS.length}</Text>
          </Text>
          <Text style={styles.summaryLabel}>COMPLETED</Text>
        </View>

        {pendingGems > 0 && (
          <PressScale onPress={claim} silent style={styles.claimWrap}>
            <View style={[styles.claim, { backgroundColor: theme.accent }]}>
              <Text style={styles.claimText}>CLAIM {pendingGems} 💎</Text>
            </View>
          </PressScale>
        )}

        {ACHIEVEMENTS.map(a => (
          <Row
            key={a.id}
            achievement={a}
            progressValue={a.progress(stats)}
            claimed={progress.claimed.includes(a.id)}
            accent={theme.accent}
          />
        ))}
      </ScrollView>
    </View>
  );
}

function Row({
  achievement: a,
  progressValue,
  claimed,
  accent,
}: {
  achievement: Achievement;
  progressValue: number;
  claimed: boolean;
  accent: string;
}) {
  const done = progressValue >= a.goal;
  const shown = Math.min(progressValue, a.goal);

  return (
    <View style={[styles.row, done && { borderColor: `${accent}44` }]}>
      <View style={[styles.iconBox, done && { backgroundColor: `${accent}22` }]}>
        <Text style={[styles.icon, !done && styles.iconDim]}>{a.icon}</Text>
      </View>

      <View style={styles.rowBody}>
        <View style={styles.rowTop}>
          <Text style={styles.rowName}>{a.name}</Text>
          <Text style={[styles.reward, done && { color: accent }]}>
            {claimed ? '✓' : `+${a.reward} 💎`}
          </Text>
        </View>
        <Text style={styles.rowDesc}>{a.desc}</Text>
        <View style={styles.rowProgress}>
          <ProgressBar value={shown} goal={a.goal} color={done ? accent : '#8894A8'} />
          <Text style={styles.rowCount}>
            {shown}/{a.goal}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#04060A' },
  list: { paddingHorizontal: space.lg, gap: space.md },
  summary: { alignItems: 'center', paddingBottom: space.md },
  summaryValue: { ...font.display, fontSize: 44, color: ui.text },
  summaryTotal: { ...font.h2, color: ui.textFaint },
  summaryLabel: { ...font.caption, letterSpacing: 3, color: ui.textFaint },

  claimWrap: { width: '100%' },
  claim: {
    height: 50,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  claimText: { ...font.button, color: '#0B1220' },

  row: {
    flexDirection: 'row',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: ui.glass,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: ui.hairline,
  },
  iconBox: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  icon: { fontSize: 20 },
  iconDim: { opacity: 0.45 },
  rowBody: { flex: 1, gap: 5 },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowName: { ...font.body, fontWeight: '700', color: ui.text },
  reward: { ...font.caption, color: ui.textFaint },
  rowDesc: { ...font.caption, color: ui.textDim },
  rowProgress: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: 3 },
  rowCount: { ...font.caption, color: ui.textFaint, width: 52, textAlign: 'right' },
});
