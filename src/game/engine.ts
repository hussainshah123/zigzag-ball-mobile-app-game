/**
 * Pure, worklet-safe game math. Nothing in here touches React or shared values,
 * so it can be called from the frame callback on the UI thread and unit-tested
 * from plain JS.
 */
import {
  GEM_CHANCE,
  ISO,
  ITEM_FIRST_K,
  ITEM_GAP_MAX,
  ITEM_GAP_MIN,
  IT_DOUBLE,
  IT_GEM,
  IT_MAGNET,
  IT_SHIELD,
  IT_SLOW,
  NARROW_FROM,
  NARROW_TO,
  PATH_W_MIN,
  RUN_MAX_EASY,
  RUN_MAX_HARD,
  RUN_MIN,
  SPEED_STOPS,
  SPEED_VALUES,
  START_RUN,
} from './config';

/** The rolling path window. Tile `base + i` has u = `u[i]`, v = `base + i - u[i]`. */
export type PathWindow = {
  base: number;
  u: number[];
  /** Index of the newest generated tile. */
  genK: number;
  /** u of the newest generated tile. */
  genU: number;
  /** Axis of the run in progress: 0 = +u, 1 = +v. */
  runAxis: number;
  /** Steps left in the run in progress. */
  runLeft: number;
  /** Tiles until the next item spawns. */
  itemIn: number;
};

export type Item = {
  /** Tile the item sits on. */
  k: number;
  u: number;
  v: number;
  type: number;
  taken: number;
};

export function clamp(v: number, lo: number, hi: number) {
  'worklet';
  return v < lo ? lo : v > hi ? hi : v;
}

export function mix(a: number, b: number, t: number) {
  'worklet';
  return a + (b - a) * t;
}

/** Frame-rate independent exponential smoothing factor. */
export function smoothing(rate: number, dt: number) {
  'worklet';
  return 1 - Math.exp(-rate * dt);
}

export function projX(u: number, v: number, k: number) {
  'worklet';
  return (u - v) * k;
}

export function projY(u: number, v: number, k: number) {
  'worklet';
  return (u + v) * k * ISO;
}

/** u of tile `k`, or a sentinel that can never match a real tile. */
export function tileU(win: PathWindow, k: number) {
  'worklet';
  const i = k - win.base;
  if (i < 0 || i >= win.u.length) return -1e9;
  return win.u[i];
}

/** Ball speed in tiles/sec for a score. */
export function speedForScore(score: number) {
  'worklet';
  const n = SPEED_STOPS.length;
  if (score <= SPEED_STOPS[0]) return SPEED_VALUES[0];
  for (let i = 1; i < n; i++) {
    if (score < SPEED_STOPS[i]) {
      const t = (score - SPEED_STOPS[i - 1]) / (SPEED_STOPS[i] - SPEED_STOPS[i - 1]);
      return mix(SPEED_VALUES[i - 1], SPEED_VALUES[i], t);
    }
  }
  return SPEED_VALUES[n - 1];
}

/** Path width in tiles: full width early, narrowing once the score climbs. */
export function widthForScore(score: number) {
  'worklet';
  if (score <= NARROW_FROM) return 1;
  const t = clamp((score - NARROW_FROM) / (NARROW_TO - NARROW_FROM), 0, 1);
  return mix(1, PATH_W_MIN, t);
}

/** Longest straight run allowed at a score — shorter runs mean more taps. */
export function runMaxForScore(score: number) {
  'worklet';
  const t = clamp(score / 140, 0, 1);
  return Math.round(mix(RUN_MAX_EASY, RUN_MAX_HARD, t));
}

export function randomRun(score: number) {
  'worklet';
  const hi = runMaxForScore(score);
  return RUN_MIN + Math.floor(Math.random() * (hi - RUN_MIN + 1));
}

export function randomItemGap() {
  'worklet';
  return ITEM_GAP_MIN + Math.floor(Math.random() * (ITEM_GAP_MAX - ITEM_GAP_MIN + 1));
}

export function randomItemType() {
  'worklet';
  if (Math.random() < GEM_CHANCE) return IT_GEM;
  const r = Math.random();
  if (r < 0.3) return IT_SHIELD;
  if (r < 0.6) return IT_MAGNET;
  if (r < 0.8) return IT_SLOW;
  return IT_DOUBLE;
}

/**
 * Is tile `k` part of a run along +u? A tile can belong to two runs at once —
 * that is exactly what a corner is — so both tests can pass.
 */
export function inURun(win: PathWindow, k: number, u: number) {
  'worklet';
  return tileU(win, k - 1) === u - 1 || tileU(win, k + 1) === u + 1;
}

export function inVRun(win: PathWindow, k: number, u: number) {
  'worklet';
  return tileU(win, k - 1) === u || tileU(win, k + 1) === u;
}

/**
 * Exact test: is the point (bu, bv) inside the painted path of width `w`?
 *
 * The path is a chain of axis-aligned bands in tile space, each inset by
 * (1 - w) / 2 on its perpendicular axis, so the test reduces to "find my tile,
 * then check the band(s) that tile belongs to".
 */
export function onPath(win: PathWindow, bu: number, bv: number, w: number) {
  'worklet';
  const fu = Math.floor(bu);
  const fv = Math.floor(bv);
  const k = fu + fv;
  if (tileU(win, k) !== fu) return false;

  const m = (1 - w) / 2;
  if (inURun(win, k, fu) && bv >= fv + m && bv <= fv + 1 - m) return true;
  if (inVRun(win, k, fu) && bu >= fu + m && bu <= fu + 1 - m) return true;
  return false;
}

/** `onPath` with a forgiveness margin, so near-misses at corners survive. */
export function onPathTolerant(
  win: PathWindow,
  bu: number,
  bv: number,
  w: number,
  tol: number,
) {
  'worklet';
  if (onPath(win, bu, bv, w)) return true;
  if (onPath(win, bu - tol, bv, w)) return true;
  if (onPath(win, bu + tol, bv, w)) return true;
  if (onPath(win, bu, bv - tol, w)) return true;
  if (onPath(win, bu, bv + tol, w)) return true;
  return false;
}

/** Axis the path continues along at tile k (0 = +u, 1 = +v). */
export function axisAt(win: PathWindow, k: number, u: number) {
  'worklet';
  return tileU(win, k + 1) === u + 1 ? 0 : 1;
}

/**
 * Extend the path so tiles up to `targetK` exist, trimming the tail. Returns a
 * fresh window (and pushes any spawned items into `spawned`) or null when
 * nothing had to change — the caller uses that to skip the shared-value write.
 */
export function growPath(
  win: PathWindow,
  targetK: number,
  keepFromK: number,
  score: number,
  maxLen: number,
  spawned: Item[],
): PathWindow | null {
  'worklet';
  if (win.genK >= targetK) return null;

  const u = win.u.slice();
  let base = win.base;
  let genK = win.genK;
  let genU = win.genU;
  let runAxis = win.runAxis;
  let runLeft = win.runLeft;
  let itemIn = win.itemIn;

  while (genK < targetK) {
    if (runLeft <= 0) {
      runAxis = runAxis === 0 ? 1 : 0;
      runLeft = randomRun(score);
    }
    runLeft -= 1;
    genK += 1;
    if (runAxis === 0) genU += 1;
    u.push(genU);

    itemIn -= 1;
    if (itemIn <= 0) {
      itemIn = randomItemGap();
      spawned.push({
        k: genK,
        u: genU,
        v: genK - genU,
        type: randomItemType(),
        taken: 0,
      });
    }
  }

  // Trim tiles that have scrolled off the bottom, but never past keepFromK.
  const maxDrop = Math.min(u.length - 1, keepFromK - base);
  const over = u.length - maxLen;
  const drop = Math.max(0, Math.min(over, maxDrop));
  if (drop > 0) {
    u.splice(0, drop);
    base += drop;
  }

  return { base, u, genK, genU, runAxis, runLeft, itemIn };
}

/** Fresh path: a short straight runway, then random zigzag. */
export function initialPath(): PathWindow {
  'worklet';
  return {
    base: 0,
    u: [0],
    genK: 0,
    genU: 0,
    runAxis: 0,
    runLeft: START_RUN,
    itemIn: ITEM_FIRST_K,
  };
}
