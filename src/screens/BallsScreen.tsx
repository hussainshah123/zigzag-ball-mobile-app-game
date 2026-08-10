/**
 * Ball collection. Appearance only — skins never touch gameplay.
 *
 * Grid previews are static (no spin) so the screen costs nothing to keep on
 * screen; only the selected skin animates.
 */
import React, { useCallback, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { playSfx } from '../audio/sfx';
import { BALLS, type BallSkin } from '../theme/balls';
import { font, radius, space, ui } from '../theme/tokens';
import { themeById } from '../theme/themes';
import { useProgress } from '../state/progress';
import { BallVisual } from '../ui/BallVisual';
import { ThemeBackdrop } from '../ui/ThemeBackdrop';
import { GemPill, ScreenHeader } from '../ui/atoms';
import { PressScale } from '../ui/PressScale';
import type { ScreenProps } from '../navigation/types';

export function BallsScreen({ navigation }: ScreenProps<'Balls'>) {
  const insets = useSafeAreaInsets();
  const { progress, buyBall, selectBall } = useProgress();
  const theme = themeById(progress.theme);
  const [denied, setDenied] = useState(0);
  const deniedFor = useRef<string | null>(null);

  const onCardPress = useCallback(
    (skin: BallSkin) => {
      if (progress.owned.includes(skin.id)) {
        if (skin.id !== progress.ball) {
          selectBall(skin.id);
          playSfx('click');
        }
        return;
      }
      if (progress.gems >= skin.price) {
        if (buyBall(skin.id)) playSfx('unlock');
        return;
      }
      // Not enough gems: nudge the card instead of a silent no-op.
      deniedFor.current = skin.id;
      setDenied(n => n + 1);
    },
    [buyBall, progress.ball, progress.gems, progress.owned, selectBall],
  );

  return (
    <View style={styles.root}>
      <ThemeBackdrop theme={theme} />
      <View style={{ paddingTop: insets.top + space.md }}>
        <ScreenHeader
          title="BALLS"
          onBack={navigation.goBack}
          right={<GemPill count={progress.gems} accent={theme.accent} />}
        />
      </View>

      <ScrollView
        contentContainerStyle={[styles.grid, { paddingBottom: insets.bottom + space.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        {BALLS.map(skin => (
          <BallCard
            key={skin.id}
            skin={skin}
            owned={progress.owned.includes(skin.id)}
            selected={progress.ball === skin.id}
            affordable={progress.gems >= skin.price}
            accent={theme.accent}
            shakeKey={deniedFor.current === skin.id ? denied : 0}
            onPress={() => onCardPress(skin)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

function BallCard({
  skin,
  owned,
  selected,
  affordable,
  accent,
  shakeKey,
  onPress,
}: {
  skin: BallSkin;
  owned: boolean;
  selected: boolean;
  affordable: boolean;
  accent: string;
  shakeKey: number;
  onPress: () => void;
}) {
  const shake = useSharedValue(0);

  React.useEffect(() => {
    if (shakeKey === 0) return;
    shake.value = withSequence(
      withTiming(-1, { duration: 60 }),
      withTiming(1, { duration: 60 }),
      withTiming(-0.6, { duration: 60 }),
      withTiming(0, { duration: 60 }),
    );
  }, [shake, shakeKey]);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shake.value * 7 }],
  }));

  return (
    <Animated.View style={[styles.cardWrap, shakeStyle]}>
      <PressScale onPress={onPress} silent style={styles.cardPress}>
        <View
          style={[
            styles.card,
            selected && styles.cardSelected,
            selected && { borderColor: accent },
          ]}
        >
          <View style={!owned && styles.locked}>
            <BallVisual skin={skin} size={104} spin={selected} glow={owned} />
          </View>

          <Text style={styles.name}>{skin.name}</Text>

          {selected ? (
            <View style={[styles.tag, { backgroundColor: accent }]}>
              <Text style={styles.tagTextDark}>SELECTED</Text>
            </View>
          ) : owned ? (
            <View style={styles.tagGhost}>
              <Text style={styles.tagText}>TAP TO USE</Text>
            </View>
          ) : (
            <View style={[styles.tagGhost, !affordable && styles.tagLocked]}>
              <Text style={[styles.tagText, !affordable && { color: ui.danger }]}>
                💎 {skin.price}
              </Text>
            </View>
          )}
        </View>
      </PressScale>
      {!owned && <Text style={styles.blurb}>{skin.blurb}</Text>}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#04060A' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: space.lg,
    gap: space.md,
    justifyContent: 'space-between',
  },
  cardWrap: { width: '48%' },
  cardPress: { width: '100%' },
  card: {
    alignItems: 'center',
    paddingVertical: space.lg,
    borderRadius: radius.lg,
    backgroundColor: ui.glass,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: ui.hairline,
    gap: space.sm,
  },
  cardSelected: { backgroundColor: 'rgba(255,255,255,0.07)' },
  locked: { opacity: 0.42 },
  name: { ...font.body, fontWeight: '700', color: ui.text },
  tag: {
    paddingHorizontal: space.md,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  tagGhost: {
    paddingHorizontal: space.md,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  tagLocked: { backgroundColor: 'rgba(255,107,107,0.12)' },
  tagText: { ...font.caption, color: ui.textDim, letterSpacing: 1 },
  tagTextDark: { ...font.caption, color: '#0B1220', fontWeight: '800', letterSpacing: 1 },
  blurb: {
    ...font.caption,
    color: ui.textFaint,
    textAlign: 'center',
    marginTop: space.sm,
    paddingHorizontal: space.xs,
  },
});
