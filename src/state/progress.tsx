/**
 * Persisted player progress: best score, gems, owned balls, selected theme and
 * settings. Writes are debounced so finishing a run never blocks a transition.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { ACHIEVEMENTS, isEarned, type Stats } from '../data/achievements';
import { BALLS, DEFAULT_BALL } from '../theme/balls';
import { DEFAULT_THEME, THEMES, unlockedThemeIds } from '../theme/themes';
import { setSfxEnabled } from '../audio/sfx';

const KEY = 'zigzagball.progress.v1';

export type Progress = {
  best: number;
  gems: number;
  gemsLifetime: number;
  games: number;
  bestGemsRun: number;
  powerUps: number;
  turns: number;
  owned: string[];
  ball: string;
  theme: string;
  claimed: string[];
  /** Themes unlocked by watching an ad, on top of the score-gated ones. */
  themesUnlocked: string[];
  /** When the free-gems ad was last watched (epoch ms), for the cooldown. */
  adGemsAt: number;
  sound: boolean;
  /** Extra bloom / particles. Off gives a few more frames of headroom. */
  highFx: boolean;
};

const INITIAL: Progress = {
  best: 0,
  gems: 0,
  gemsLifetime: 0,
  games: 0,
  bestGemsRun: 0,
  powerUps: 0,
  turns: 0,
  owned: [DEFAULT_BALL.id],
  ball: DEFAULT_BALL.id,
  theme: DEFAULT_THEME.id,
  claimed: [],
  themesUnlocked: [],
  adGemsAt: 0,
  sound: true,
  highFx: true,
};

export type RunResult = {
  score: number;
  gems: number;
  turns: number;
  powerUps: number;
};

export type RunSummary = {
  score: number;
  best: number;
  gems: number;
  isRecord: boolean;
  /** Achievements that completed on this run, already paid out. */
  earned: typeof ACHIEVEMENTS;
  /** Themes that just became available. */
  themes: string[];
  /** Gems awarded by achievements. */
  bonus: number;
};

type Ctx = {
  progress: Progress;
  ready: boolean;
  /** Fold a finished run into progress and return what the player just earned. */
  finishRun: (run: RunResult) => RunSummary;
  buyBall: (id: string) => boolean;
  selectBall: (id: string) => void;
  selectTheme: (id: string) => void;
  /** Ad rewards — no gems are spent. */
  unlockBallFree: (id: string) => void;
  unlockThemeFree: (id: string) => void;
  grantGems: (amount: number) => void;
  setSetting: (patch: Partial<Pick<Progress, 'sound' | 'highFx'>>) => void;
  claimAll: () => number;
  reset: () => void;
};

const ProgressContext = createContext<Ctx | null>(null);

export function statsOf(p: Progress): Stats {
  return {
    best: p.best,
    gems: p.gems,
    gemsLifetime: p.gemsLifetime,
    games: p.games,
    bestGemsRun: p.bestGemsRun,
    powerUps: p.powerUps,
    turns: p.turns,
    owned: p.owned,
  };
}

export { unlockedThemeIds };

export function ProgressProvider({ children }: { children: React.ReactNode }) {
  const [progress, setProgress] = useState<Progress>(INITIAL);
  const [ready, setReady] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(progress);
  latest.current = progress;

  // Load once.
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(KEY)
      .then(raw => {
        if (!alive) return;
        if (raw) {
          try {
            const saved = JSON.parse(raw) as Partial<Progress>;
            const merged: Progress = { ...INITIAL, ...saved };
            // Guard against hand-edited or partially migrated data.
            merged.owned = Array.from(
              new Set([DEFAULT_BALL.id, ...(merged.owned ?? [])]),
            ).filter(id => BALLS.some(b => b.id === id));
            if (!merged.owned.includes(merged.ball)) merged.ball = DEFAULT_BALL.id;
            merged.themesUnlocked = (merged.themesUnlocked ?? []).filter(id =>
              THEMES.some(t => t.id === id),
            );
            if (!unlockedThemeIds(merged.best, merged.themesUnlocked).includes(merged.theme)) {
              merged.theme = DEFAULT_THEME.id;
            }
            setProgress(merged);
            setSfxEnabled(merged.sound);
          } catch {
            // Corrupt payload: start fresh rather than crash on launch.
          }
        }
      })
      .finally(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);

  const persist = useCallback((next: Progress) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
    }, 250);
  }, []);

  const update = useCallback(
    (fn: (p: Progress) => Progress) => {
      setProgress(prev => {
        const next = fn(prev);
        latest.current = next;
        persist(next);
        return next;
      });
    },
    [persist],
  );

  useEffect(
    () => () => {
      // Flush on unmount so a fast app kill doesn't lose the last run.
      if (saveTimer.current) clearTimeout(saveTimer.current);
      AsyncStorage.setItem(KEY, JSON.stringify(latest.current)).catch(() => {});
    },
    [],
  );

  const finishRun = useCallback(
    (run: RunResult): RunSummary => {
      const prev = latest.current;
      const isRecord = run.score > prev.best;
      const beforeThemes = unlockedThemeIds(prev.best, prev.themesUnlocked);

      let next: Progress = {
        ...prev,
        best: Math.max(prev.best, run.score),
        gems: prev.gems + run.gems,
        gemsLifetime: prev.gemsLifetime + run.gems,
        games: prev.games + 1,
        bestGemsRun: Math.max(prev.bestGemsRun, run.gems),
        powerUps: prev.powerUps + run.powerUps,
        turns: prev.turns + run.turns,
      };

      // Pay out anything that completed with this run.
      const stats = statsOf(next);
      const earned = ACHIEVEMENTS.filter(
        a => isEarned(a, stats) && !next.claimed.includes(a.id),
      );
      const bonus = earned.reduce((sum, a) => sum + a.reward, 0);
      if (bonus > 0) {
        next = {
          ...next,
          gems: next.gems + bonus,
          gemsLifetime: next.gemsLifetime + bonus,
          claimed: [...next.claimed, ...earned.map(a => a.id)],
        };
      }

      const themes = unlockedThemeIds(next.best, next.themesUnlocked).filter(
        id => !beforeThemes.includes(id),
      );

      latest.current = next;
      setProgress(next);
      persist(next);

      return {
        score: run.score,
        best: next.best,
        gems: run.gems,
        isRecord,
        earned,
        themes,
        bonus,
      };
    },
    [persist],
  );

  const buyBall = useCallback(
    (id: string) => {
      const p = latest.current;
      const skin = BALLS.find(b => b.id === id);
      if (!skin || p.owned.includes(id) || p.gems < skin.price) return false;
      update(cur => ({
        ...cur,
        gems: cur.gems - skin.price,
        owned: [...cur.owned, id],
        ball: id,
      }));
      return true;
    },
    [update],
  );

  const selectBall = useCallback(
    (id: string) => update(p => (p.owned.includes(id) ? { ...p, ball: id } : p)),
    [update],
  );

  const selectTheme = useCallback(
    (id: string) =>
      update(p =>
        unlockedThemeIds(p.best, p.themesUnlocked).includes(id) ? { ...p, theme: id } : p,
      ),
    [update],
  );

  /** Reward paths: granted by an ad, so they never charge gems. */
  const unlockBallFree = useCallback(
    (id: string) => {
      if (!BALLS.some(b => b.id === id)) return;
      update(p =>
        p.owned.includes(id) ? p : { ...p, owned: [...p.owned, id], ball: id },
      );
    },
    [update],
  );

  const unlockThemeFree = useCallback(
    (id: string) => {
      if (!THEMES.some(t => t.id === id)) return;
      update(p =>
        p.themesUnlocked.includes(id)
          ? { ...p, theme: id }
          : { ...p, themesUnlocked: [...p.themesUnlocked, id], theme: id },
      );
    },
    [update],
  );

  const grantGems = useCallback(
    (amount: number) => {
      if (amount <= 0) return;
      update(p => ({
        ...p,
        gems: p.gems + amount,
        gemsLifetime: p.gemsLifetime + amount,
        adGemsAt: Date.now(),
      }));
    },
    [update],
  );

  const setSetting = useCallback(
    (patch: Partial<Pick<Progress, 'sound' | 'highFx'>>) => {
      if (patch.sound !== undefined) setSfxEnabled(patch.sound);
      update(p => ({ ...p, ...patch }));
    },
    [update],
  );

  const claimAll = useCallback(() => {
    const p = latest.current;
    const stats = statsOf(p);
    const earned = ACHIEVEMENTS.filter(
      a => isEarned(a, stats) && !p.claimed.includes(a.id),
    );
    const bonus = earned.reduce((sum, a) => sum + a.reward, 0);
    if (bonus === 0) return 0;
    update(cur => ({
      ...cur,
      gems: cur.gems + bonus,
      gemsLifetime: cur.gemsLifetime + bonus,
      claimed: [...cur.claimed, ...earned.map(a => a.id)],
    }));
    return bonus;
  }, [update]);

  const reset = useCallback(() => {
    const keep = { sound: latest.current.sound, highFx: latest.current.highFx };
    update(() => ({ ...INITIAL, ...keep }));
  }, [update]);

  const value = useMemo<Ctx>(
    () => ({
      progress,
      ready,
      finishRun,
      buyBall,
      selectBall,
      selectTheme,
      unlockBallFree,
      unlockThemeFree,
      grantGems,
      setSetting,
      claimAll,
      reset,
    }),
    [
      progress,
      ready,
      finishRun,
      buyBall,
      selectBall,
      selectTheme,
      unlockBallFree,
      unlockThemeFree,
      grantGems,
      setSetting,
      claimAll,
      reset,
    ],
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): Ctx {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress must be used inside <ProgressProvider>');
  return ctx;
}
