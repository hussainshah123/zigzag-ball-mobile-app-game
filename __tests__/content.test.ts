/**
 * Content invariants for the pure data modules: skins, themes and achievements.
 * These catch the kind of mistake that only shows up as a black screen or an
 * unreachable reward, which is hard to spot by reading the tables.
 */
import { unitConfigured } from '../src/ads/config';
import { ACHIEVEMENTS, isEarned, pendingRewards, type Stats } from '../src/data/achievements';
import { BALLS, DEFAULT_BALL, ballById } from '../src/theme/balls';
import {
  DEFAULT_THEME,
  THEMES,
  isThemeUnlocked,
  themeById,
  unlockedThemeIds,
} from '../src/theme/themes';

const HEX = /^#[0-9A-Fa-f]{6}$/;

const emptyStats: Stats = {
  best: 0,
  gems: 0,
  gemsLifetime: 0,
  games: 0,
  bestGemsRun: 0,
  powerUps: 0,
  turns: 0,
  owned: [DEFAULT_BALL.id],
};

describe('ball skins', () => {
  it('has the seven advertised skins with unique ids', () => {
    expect(BALLS).toHaveLength(7);
    expect(new Set(BALLS.map(b => b.id)).size).toBe(7);
  });

  it('gives away exactly one skin for free', () => {
    expect(BALLS.filter(b => b.price === 0)).toHaveLength(1);
    expect(DEFAULT_BALL.price).toBe(0);
  });

  it('prices skins in increasing order', () => {
    const prices = BALLS.map(b => b.price);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
  });

  it('uses parseable colors everywhere', () => {
    BALLS.forEach(b => {
      [...b.colors, b.detail, b.glow].forEach(c => expect(c).toMatch(HEX));
      expect(b.glowStrength).toBeGreaterThan(0);
      expect(b.glowStrength).toBeLessThanOrEqual(1);
    });
  });

  it('falls back to the default skin for an unknown id', () => {
    expect(ballById('nope').id).toBe(DEFAULT_BALL.id);
    expect(ballById('fire').id).toBe('fire');
  });
});

describe('themes', () => {
  it('has the six advertised themes with unique ids', () => {
    expect(THEMES).toHaveLength(6);
    expect(new Set(THEMES.map(t => t.id)).size).toBe(6);
  });

  it('unlocks the first theme from the start, in increasing order', () => {
    expect(DEFAULT_THEME.unlockAt).toBe(0);
    const gates = THEMES.map(t => t.unlockAt);
    expect([...gates].sort((a, b) => a - b)).toEqual(gates);
  });

  it('uses parseable colors everywhere', () => {
    THEMES.forEach(t => {
      [...t.bg, t.pathTop, t.pathSide, t.pathTile, t.pathEdge, t.accent, t.deco].forEach(
        c => expect(c).toMatch(HEX),
      );
    });
  });

  it('gates on best score', () => {
    const locked = THEMES[THEMES.length - 1];
    expect(isThemeUnlocked(locked, 0)).toBe(false);
    expect(isThemeUnlocked(locked, locked.unlockAt)).toBe(true);
    expect(themeById('nope').id).toBe(DEFAULT_THEME.id);
  });

  it('opens a locked theme when an ad unlocked it', () => {
    const locked = THEMES[THEMES.length - 1];
    expect(isThemeUnlocked(locked, 0)).toBe(false);
    expect(isThemeUnlocked(locked, 0, [locked.id])).toBe(true);
    expect(unlockedThemeIds(0)).toEqual([DEFAULT_THEME.id]);
    expect(unlockedThemeIds(0, [locked.id])).toEqual([DEFAULT_THEME.id, locked.id]);
  });

  it('never double-lists a theme earned both ways', () => {
    const first = THEMES[0];
    expect(unlockedThemeIds(0, [first.id])).toEqual([first.id]);
  });

  it('ignores unknown ids in the ad-unlock list', () => {
    expect(unlockedThemeIds(0, ['not-a-theme'])).toEqual([DEFAULT_THEME.id]);
  });

  it('keeps every theme reachable by playing', () => {
    // Nothing may be gated behind a score the difficulty curve can't produce.
    THEMES.forEach(t => expect(t.unlockAt).toBeLessThanOrEqual(1000));
  });
});

describe('achievements', () => {
  it('has unique ids and a positive reward each', () => {
    expect(new Set(ACHIEVEMENTS.map(a => a.id)).size).toBe(ACHIEVEMENTS.length);
    ACHIEVEMENTS.forEach(a => {
      expect(a.reward).toBeGreaterThan(0);
      expect(a.goal).toBeGreaterThan(0);
    });
  });

  it('starts with nothing earned', () => {
    ACHIEVEMENTS.forEach(a => expect(isEarned(a, emptyStats)).toBe(false));
    expect(pendingRewards(emptyStats, [])).toHaveLength(0);
  });

  it('earns on reaching the goal, not before', () => {
    const a = ACHIEVEMENTS.find(x => x.id === 'score-50')!;
    expect(isEarned(a, { ...emptyStats, best: 49 })).toBe(false);
    expect(isEarned(a, { ...emptyStats, best: 50 })).toBe(true);
  });

  it('stops listing a reward once it has been claimed', () => {
    const stats = { ...emptyStats, games: 1 };
    const first = pendingRewards(stats, []);
    expect(first.map(a => a.id)).toContain('first-roll');
    expect(pendingRewards(stats, ['first-roll']).map(a => a.id)).not.toContain('first-roll');
  });

  it('can be completed in full, and pays out a meaningful total', () => {
    const maxed: Stats = {
      best: 10_000,
      gems: 10_000,
      gemsLifetime: 10_000,
      games: 10_000,
      bestGemsRun: 100,
      powerUps: 1000,
      turns: 100_000,
      owned: BALLS.map(b => b.id),
    };
    expect(pendingRewards(maxed, [])).toHaveLength(ACHIEVEMENTS.length);
    const total = ACHIEVEMENTS.reduce((sum, a) => sum + a.reward, 0);
    // Enough to matter against skin prices, not enough to buy the set outright.
    const cheapest = Math.min(...BALLS.filter(b => b.price > 0).map(b => b.price));
    const everything = BALLS.reduce((sum, b) => sum + b.price, 0);
    expect(total).toBeGreaterThan(cheapest);
    expect(total).toBeLessThan(everything);
  });

  it('tracks progress against the stat it claims to', () => {
    const gemAch = ACHIEVEMENTS.find(x => x.id === 'gems-500')!;
    expect(gemAch.progress({ ...emptyStats, gemsLifetime: 123 })).toBe(123);
    const runAch = ACHIEVEMENTS.find(x => x.id === 'gems-run-10')!;
    expect(runAch.progress({ ...emptyStats, bestGemsRun: 7 })).toBe(7);
  });
});

describe('ad unit configuration', () => {
  it('treats template placeholders as unconfigured', () => {
    // A half-filled config must never reach the SDK: an empty unit id makes the
    // banner hide itself instead of throwing, and hides reward buttons that
    // could not pay out.
    expect(unitConfigured('ca-app-pub-0000000000000000/0000000000')).toBe(false);
    expect(unitConfigured('')).toBe(false);
    expect(unitConfigured(undefined)).toBe(false);
  });

  it('accepts a real unit id', () => {
    expect(unitConfigured('ca-app-pub-4687548663016677/1170095485')).toBe(true);
  });
});
