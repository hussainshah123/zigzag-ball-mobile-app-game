/**
 * The run.
 *
 * The stage is only mounted once the container has been measured, so the camera
 * anchor matches the canvas to the pixel. Taps come in through a Manual gesture,
 * which delivers touch-down on the UI thread — the shortest possible path from
 * finger to direction change.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector, useManualGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { maybeShowRetryInterstitial } from '../ads/interstitial';
import { useRewarded } from '../ads/useRewarded';
import { playSfx } from '../audio/sfx';
import { GameCanvas } from '../game/GameCanvas';
import { GameHud } from '../game/GameHud';
import { useGame, type RunOutcome } from '../game/useGame';
import { clamp } from '../game/engine';
import { ballById } from '../theme/balls';
import { themeById } from '../theme/themes';
import { useProgress, type RunSummary } from '../state/progress';
import { ContinuePrompt } from './ContinuePrompt';
import { GameOverOverlay } from './GameOverOverlay';
import type { ScreenProps } from '../navigation/types';

export function GameScreen({ navigation }: ScreenProps<'Game'>) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width < 1 || height < 1) return;
    setSize(prev => (prev && prev.w === width && prev.h === height ? prev : { w: width, h: height }));
  }, []);

  return (
    <View style={styles.root} onLayout={onLayout}>
      {size ? <Stage width={size.w} height={size.h} navigation={navigation} /> : null}
    </View>
  );
}

function Stage({
  width,
  height,
  navigation,
}: {
  width: number;
  height: number;
  navigation: ScreenProps<'Game'>['navigation'];
}) {
  const insets = useSafeAreaInsets();
  const { progress, finishRun } = useProgress();
  const theme = themeById(progress.theme);
  const ball = ballById(progress.ball);

  // Tile size scales with the screen so the path reads the same on any device.
  const K = useMemo(() => clamp(width / 7.6, 42, 62), [width]);

  const ad = useRewarded();
  const [summary, setSummary] = useState<RunSummary | null>(null);
  /** Death that has not been committed yet, while "continue?" is on screen. */
  const [pending, setPending] = useState<RunOutcome | null>(null);
  const [continueUsed, setContinueUsed] = useState(false);

  /** Fold the run into progress and show the final card. */
  const commit = useCallback(
    (outcome: RunOutcome) => {
      setPending(null);
      const result = finishRun(outcome);
      setSummary(result);
      playSfx(result.isRecord ? 'record' : 'over');
    },
    [finishRun],
  );

  const onDead = useCallback(
    (outcome: RunOutcome) => {
      // Offer the continue once per run, and only if it is worth the player's
      // time — nothing to save on a two-tile run.
      if (!continueUsed && ad.available && outcome.score >= 5) {
        setPending(outcome);
        return;
      }
      commit(outcome);
    },
    [ad.available, commit, continueUsed],
  );

  const api = useGame({ width, height, K, onDead });
  const { reset, revive, setActive, turn } = api;

  // Fresh run on mount.
  useEffect(() => {
    reset();
  }, [reset]);

  // Stop simulating while the screen is not focused.
  useEffect(() => {
    const onFocus = navigation.addListener('focus', () => setActive(true));
    const onBlur = navigation.addListener('blur', () => setActive(false));
    return () => {
      onFocus();
      onBlur();
      setActive(false);
    };
  }, [navigation, setActive]);

  // A manual gesture fires on raw touch-down, which is the shortest path from
  // finger to direction change — a tap gesture would first wait to rule out a
  // drag, and that delay is felt at eight tiles a second.
  const tap = useManualGesture({
    onTouchesDown: () => {
      'worklet';
      turn();
    },
  });

  const onContinue = useCallback(async () => {
    const outcome = pending;
    if (!outcome) return;
    if (await ad.watch()) {
      setContinueUsed(true);
      setPending(null);
      revive();
      return;
    }
    // Ad failed or was skipped: the run still has to end.
    commit(outcome);
  }, [ad, commit, pending, revive]);

  const onDecline = useCallback(() => {
    if (pending) commit(pending);
  }, [commit, pending]);

  const retrying = useRef(false);
  const retry = useCallback(async () => {
    // Ignore double taps while an interstitial is up.
    if (retrying.current) return;
    retrying.current = true;
    await maybeShowRetryInterstitial();
    retrying.current = false;
    setSummary(null);
    setPending(null);
    setContinueUsed(false);
    reset();
  }, [reset]);

  const goHome = useCallback(() => {
    setActive(false);
    navigation.navigate('Home');
  }, [navigation, setActive]);

  return (
    <View style={styles.root}>
      <GestureDetector gesture={tap}>
        <View style={styles.stage}>
          <GameCanvas api={api} theme={theme} ball={ball} highFx={progress.highFx} />
          <GameHud state={api.state} accent={theme.accent} top={insets.top} />
        </View>
      </GestureDetector>

      {pending && (
        <ContinuePrompt
          score={pending.score}
          accent={theme.accent}
          busy={ad.busy}
          notice={ad.notice}
          onWatch={onContinue}
          onDecline={onDecline}
        />
      )}

      {summary && (
        <GameOverOverlay
          summary={summary}
          accent={theme.accent}
          onRetry={retry}
          onHome={goHome}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#04060A' },
  stage: { flex: 1 },
});
