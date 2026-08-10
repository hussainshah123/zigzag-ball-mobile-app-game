/**
 * Settings: audio, effects, theme picker, and a two-step progress reset.
 * Themes unlock with best score, so locked tiles show the score you need.
 */
import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useRewarded } from '../ads/useRewarded';
import { playSfx } from '../audio/sfx';
import { font, radius, space, ui } from '../theme/tokens';
import { THEMES, themeById, type GameTheme } from '../theme/themes';
import { useProgress } from '../state/progress';
import { ThemeBackdrop } from '../ui/ThemeBackdrop';
import { ScreenHeader, SectionLabel } from '../ui/atoms';
import { PressScale } from '../ui/PressScale';
import type { ScreenProps } from '../navigation/types';

export function SettingsScreen({ navigation }: ScreenProps<'Settings'>) {
  const insets = useSafeAreaInsets();
  const { progress, setSetting, selectTheme, unlockThemeFree, reset } = useProgress();
  const theme = themeById(progress.theme);
  const [confirmReset, setConfirmReset] = useState(false);
  const ad = useRewarded();

  const toggleSound = useCallback(() => {
    const next = !progress.sound;
    setSetting({ sound: next });
    // Play after enabling so the user hears the change land.
    if (next) playSfx('click');
  }, [progress.sound, setSetting]);

  const toggleFx = useCallback(() => {
    setSetting({ highFx: !progress.highFx });
    playSfx('click');
  }, [progress.highFx, setSetting]);

  const pickTheme = useCallback(
    async (t: GameTheme, unlocked: boolean) => {
      if (t.id === progress.theme) return;

      // Locked themes can be bought early with an ad instead of a high score.
      if (!unlocked) {
        if (!ad.available) return;
        if (await ad.watch()) {
          unlockThemeFree(t.id);
          playSfx('unlock');
        }
        return;
      }

      selectTheme(t.id);
      playSfx('click');
    },
    [ad, progress.theme, selectTheme, unlockThemeFree],
  );

  const doReset = useCallback(() => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    reset();
    setConfirmReset(false);
    playSfx('over');
  }, [confirmReset, reset]);

  return (
    <View style={styles.root}>
      <ThemeBackdrop theme={theme} />
      <View style={{ paddingTop: insets.top + space.md }}>
        <ScreenHeader title="SETTINGS" onBack={navigation.goBack} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + space.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        <SectionLabel>AUDIO & EFFECTS</SectionLabel>
        <View style={styles.card}>
          <ToggleRow
            icon="🔊"
            label="Sound effects"
            hint="Taps, gems, crashes"
            value={progress.sound}
            accent={theme.accent}
            onToggle={toggleSound}
          />
          <View style={styles.hairline} />
          <ToggleRow
            icon="✨"
            label="High effects"
            hint="Bloom, glow and extra particles"
            value={progress.highFx}
            accent={theme.accent}
            onToggle={toggleFx}
          />
        </View>

        <SectionLabel>THEME</SectionLabel>
        {ad.notice && <Text style={styles.adNotice}>{ad.notice}</Text>}
        <View style={styles.themeGrid}>
          {THEMES.map(t => {
            const unlocked =
              progress.best >= t.unlockAt || progress.themesUnlocked.includes(t.id);
            const active = t.id === progress.theme;
            return (
              <PressScale
                key={t.id}
                onPress={() => pickTheme(t, unlocked)}
                silent
                style={styles.themeCell}
                disabled={!unlocked && !ad.available}
              >
                <View
                  style={[
                    styles.themeCard,
                    { backgroundColor: t.bg[1] },
                    active && styles.themeCardActive,
                    active && { borderColor: t.accent },
                  ]}
                >
                  <View style={[styles.themeSwatch, { backgroundColor: t.pathTop }]} />
                  <Text style={styles.themeIcon}>{t.icon}</Text>
                  <Text style={styles.themeName}>{t.name}</Text>
                  {unlocked ? (
                    active ? (
                      <Text style={[styles.themeState, { color: t.accent }]}>ACTIVE</Text>
                    ) : (
                      <Text style={styles.themeStateDim}>TAP TO USE</Text>
                    )
                  ) : (
                    <>
                      <Text style={styles.themeLocked}>🔒 BEST {t.unlockAt}</Text>
                      {ad.available && (
                        <Text style={[styles.themeAd, { color: t.accent }]}>🎬 WATCH AD</Text>
                      )}
                    </>
                  )}
                </View>
              </PressScale>
            );
          })}
        </View>

        <SectionLabel>DATA</SectionLabel>
        <View style={styles.card}>
          <View style={styles.statsRow}>
            <Stat label="RUNS" value={progress.games} />
            <Stat label="TURNS" value={progress.turns} />
            <Stat label="GEMS EVER" value={progress.gemsLifetime} />
          </View>
          <View style={styles.hairline} />
          <PressScale onPress={doReset} silent>
            <View style={styles.resetRow}>
              <Text style={[styles.resetText, confirmReset && { color: ui.danger }]}>
                {confirmReset ? 'Tap again to erase everything' : 'Reset progress'}
              </Text>
              <Text style={styles.resetIcon}>{confirmReset ? '⚠' : '🗑'}</Text>
            </View>
          </PressScale>
        </View>

        <Text style={styles.footer}>ZigZag Ball — one tap, no mercy.</Text>
      </ScrollView>
    </View>
  );
}

function ToggleRow({
  icon,
  label,
  hint,
  value,
  accent,
  onToggle,
}: {
  icon: string;
  label: string;
  hint: string;
  value: boolean;
  accent: string;
  onToggle: () => void;
}) {
  return (
    <PressScale onPress={onToggle} silent depth={0.015}>
      <View style={styles.toggleRow}>
        <Text style={styles.toggleIcon}>{icon}</Text>
        <View style={styles.toggleText}>
          <Text style={styles.toggleLabel}>{label}</Text>
          <Text style={styles.toggleHint}>{hint}</Text>
        </View>
        <Switch value={value} accent={accent} />
      </View>
    </PressScale>
  );
}

/** Small spring-driven switch — the animation lives entirely on the UI thread. */
function Switch({ value, accent }: { value: boolean; accent: string }) {
  const on = useSharedValue(value ? 1 : 0);

  React.useEffect(() => {
    on.value = withSpring(value ? 1 : 0, { damping: 16, stiffness: 240 });
  }, [on, value]);

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: on.value > 0.5 ? accent : 'rgba(255,255,255,0.16)',
    opacity: withTiming(0.35 + on.value * 0.65),
  }));

  const knobStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: on.value * 20 }],
    backgroundColor: on.value > 0.5 ? '#0B1220' : '#FFFFFF',
  }));

  return (
    <Animated.View style={[styles.track, trackStyle]}>
      <Animated.View style={[styles.knob, knobStyle]} />
    </Animated.View>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#04060A' },
  body: { paddingHorizontal: space.lg, gap: space.sm },
  card: {
    borderRadius: radius.lg,
    backgroundColor: ui.glass,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: ui.hairline,
    marginBottom: space.lg,
    overflow: 'hidden',
  },
  hairline: { height: StyleSheet.hairlineWidth * 2, backgroundColor: ui.hairline },

  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.lg,
  },
  toggleIcon: { fontSize: 18, width: 26 },
  toggleText: { flex: 1, gap: 2 },
  toggleLabel: { ...font.body, fontWeight: '700', color: ui.text },
  toggleHint: { ...font.caption, color: ui.textFaint },
  track: {
    width: 46,
    height: 26,
    borderRadius: radius.pill,
    padding: 3,
    justifyContent: 'center',
  },
  knob: { width: 20, height: 20, borderRadius: 10 },

  themeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.md,
    marginBottom: space.lg,
    justifyContent: 'space-between',
  },
  themeCell: { width: '31%' },
  themeCard: {
    borderRadius: radius.md,
    paddingVertical: space.md,
    alignItems: 'center',
    gap: 4,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: ui.hairline,
    overflow: 'hidden',
  },
  themeCardActive: { borderWidth: 2 },
  themeSwatch: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
  },
  themeIcon: { fontSize: 20, marginTop: 4 },
  themeName: { ...font.caption, fontWeight: '700', color: ui.text },
  themeState: { ...font.caption, fontSize: 9, letterSpacing: 1 },
  themeStateDim: { ...font.caption, fontSize: 9, color: ui.textFaint, letterSpacing: 1 },
  themeLocked: { ...font.caption, fontSize: 9, color: ui.textFaint },
  themeAd: { ...font.caption, fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
  adNotice: {
    ...font.caption,
    color: ui.textFaint,
    textAlign: 'center',
    marginBottom: space.sm,
  },

  statsRow: { flexDirection: 'row', paddingVertical: space.lg },
  stat: { flex: 1, alignItems: 'center', gap: 3 },
  statValue: { ...font.h2, color: ui.text },
  statLabel: { ...font.caption, fontSize: 9, letterSpacing: 1.5, color: ui.textFaint },

  resetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    paddingVertical: space.lg,
  },
  resetText: { ...font.body, color: ui.textDim },
  resetIcon: { fontSize: 16 },

  footer: {
    ...font.caption,
    color: ui.textFaint,
    textAlign: 'center',
    marginTop: space.md,
  },
});
