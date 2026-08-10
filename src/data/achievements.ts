/**
 * Achievements. Each one is a pure function of the persisted stats, so the list
 * can be re-evaluated at any time (including after a data migration) without
 * bookkeeping drift.
 */

export type Stats = {
  /** Best score ever. */
  best: number;
  /** Spendable gems. */
  gems: number;
  /** Gems collected across all runs (never spent down). */
  gemsLifetime: number;
  /** Runs finished. */
  games: number;
  /** Most gems collected in a single run. */
  bestGemsRun: number;
  /** Power-ups picked up across all runs. */
  powerUps: number;
  /** Direction changes across all runs. */
  turns: number;
  /** Owned ball skins. */
  owned: string[];
};

export type Achievement = {
  id: string;
  name: string;
  desc: string;
  icon: string;
  /** Gems paid out when the goal is reached. */
  reward: number;
  goal: number;
  progress: (s: Stats) => number;
};

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'first-roll',
    name: 'First Roll',
    desc: 'Finish your first run',
    icon: '🎬',
    reward: 5,
    goal: 1,
    progress: s => s.games,
  },
  {
    id: 'score-25',
    name: 'Getting Warm',
    desc: 'Reach a score of 25',
    icon: '🌤',
    reward: 10,
    goal: 25,
    progress: s => s.best,
  },
  {
    id: 'score-50',
    name: 'Zig Zagger',
    desc: 'Reach a score of 50',
    icon: '⚡',
    reward: 20,
    goal: 50,
    progress: s => s.best,
  },
  {
    id: 'score-100',
    name: 'Century',
    desc: 'Reach a score of 100',
    icon: '💯',
    reward: 40,
    goal: 100,
    progress: s => s.best,
  },
  {
    id: 'score-200',
    name: 'Untouchable',
    desc: 'Reach a score of 200',
    icon: '🏆',
    reward: 80,
    goal: 200,
    progress: s => s.best,
  },
  {
    id: 'score-350',
    name: 'Legend',
    desc: 'Reach a score of 350',
    icon: '👑',
    reward: 150,
    goal: 350,
    progress: s => s.best,
  },
  {
    id: 'gems-50',
    name: 'Pocket Change',
    desc: 'Collect 50 gems in total',
    icon: '💎',
    reward: 10,
    goal: 50,
    progress: s => s.gemsLifetime,
  },
  {
    id: 'gems-500',
    name: 'Gem Hoarder',
    desc: 'Collect 500 gems in total',
    icon: '🗃',
    reward: 60,
    goal: 500,
    progress: s => s.gemsLifetime,
  },
  {
    id: 'gems-run-10',
    name: 'Clean Sweep',
    desc: 'Collect 10 gems in one run',
    icon: '🧲',
    reward: 25,
    goal: 10,
    progress: s => s.bestGemsRun,
  },
  {
    id: 'runs-25',
    name: 'Persistent',
    desc: 'Play 25 runs',
    icon: '🔁',
    reward: 20,
    goal: 25,
    progress: s => s.games,
  },
  {
    id: 'power-15',
    name: 'Power Player',
    desc: 'Grab 15 power-ups',
    icon: '🛡',
    reward: 30,
    goal: 15,
    progress: s => s.powerUps,
  },
  {
    id: 'collector',
    name: 'Collector',
    desc: 'Unlock 4 different balls',
    icon: '🎨',
    reward: 50,
    goal: 4,
    progress: s => s.owned.length,
  },
];

export function isEarned(a: Achievement, s: Stats): boolean {
  return a.progress(s) >= a.goal;
}

/** Achievements newly earned but not yet paid out. */
export function pendingRewards(s: Stats, claimed: string[]): Achievement[] {
  return ACHIEVEMENTS.filter(a => isEarned(a, s) && !claimed.includes(a.id));
}
