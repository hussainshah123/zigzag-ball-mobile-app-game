/**
 * Engine tests. These drive the real collision, generation and difficulty code
 * headlessly — no React, no native — so the rules of the game are pinned down
 * independently of the renderer.
 */
import {
  AHEAD,
  BEHIND,
  PATH_W_MIN,
  SPEED_EASE,
  SPEED_VALUES,
  SUBSTEP_U,
  TOL,
  WIN_TILES,
} from '../src/game/config';
import {
  axisAt,
  growPath,
  initialPath,
  onPath,
  onPathTolerant,
  runMaxForScore,
  smoothing,
  speedForScore,
  tileU,
  widthForScore,
  type Item,
  type PathWindow,
} from '../src/game/engine';

/** The opening window the game starts a run with. */
function openWindow(): { win: PathWindow; items: Item[] } {
  const items: Item[] = [];
  const win = growPath(initialPath(), AHEAD, -BEHIND, 0, WIN_TILES, items);
  return { win: win ?? initialPath(), items };
}

/**
 * Plays a run with a bot that turns after `turnAt` of the way across each
 * corner tile, stepping the simulation exactly like the frame callback does.
 */
function play({
  seconds,
  turnAt = 0.5,
  dt = 1 / 60,
}: {
  seconds: number;
  turnAt?: number;
  dt?: number;
}) {
  const opening = openWindow();
  let win = opening.win;
  let bu = 0.5;
  let bv = 0.5;
  let axis = 0;
  let score = 0;
  let tiles = 0;
  let speed = speedForScore(0);
  let died = false;
  let turns = 0;
  let spawnedCount = opening.items.length;
  let minAhead = Infinity;
  let minBehind = Infinity;
  let maxLen = 0;
  let lostTile = 0;

  const frames = Math.round(seconds / dt);
  for (let f = 0; f < frames && !died; f++) {
    const w = widthForScore(score);
    speed += (speedForScore(score) - speed) * smoothing(SPEED_EASE, dt);

    const fu = Math.floor(bu);
    const fv = Math.floor(bv);
    const k = fu + fv;
    const u = tileU(win, k);
    if (u !== fu) lostTile += 1;

    if (axisAt(win, k, u) !== axis) {
      const frac = axis === 0 ? bu - fu : bv - fv;
      if (frac >= turnAt) {
        axis = axis === 0 ? 1 : 0;
        turns += 1;
      }
    }

    const moved = speed * dt;
    const steps = Math.max(1, Math.ceil(moved / SUBSTEP_U));
    const step = moved / steps;
    for (let s = 0; s < steps; s++) {
      if (axis === 0) bu += step;
      else bv += step;
      if (!onPathTolerant(win, bu, bv, w, TOL)) {
        died = true;
        break;
      }
    }

    const ballK = bu + bv;
    const spawned: Item[] = [];
    const next = growPath(
      win,
      Math.ceil(ballK) + AHEAD,
      Math.floor(ballK) - BEHIND,
      score,
      WIN_TILES,
      spawned,
    );
    if (next !== null) {
      win = next;
      spawnedCount += spawned.length;
    }

    minAhead = Math.min(minAhead, win.base + win.u.length - 1 - ballK);
    minBehind = Math.min(minBehind, ballK - win.base);
    maxLen = Math.max(maxLen, win.u.length);

    const travelled = Math.floor(bu + bv - 1);
    if (travelled > tiles) {
      score += travelled - tiles;
      tiles = travelled;
    }
  }

  return { score, turns, died, spawnedCount, minAhead, minBehind, maxLen, lostTile, speed };
}

describe('path window', () => {
  it('starts with a runway long enough to fill the screen', () => {
    const { win } = openWindow();
    expect(win.u.length).toBeGreaterThan(AHEAD);
    expect(win.base).toBe(0);
  });

  it('keeps u + v equal to the tile index for every tile', () => {
    const { win } = openWindow();
    win.u.forEach((u, i) => {
      const k = win.base + i;
      const v = k - u;
      expect(u + v).toBe(k);
      expect(u).toBeGreaterThanOrEqual(0);
      expect(v).toBeGreaterThanOrEqual(0);
    });
  });

  it('only ever steps one tile along one axis', () => {
    const { win } = openWindow();
    for (let i = 1; i < win.u.length; i++) {
      const d = win.u[i] - win.u[i - 1];
      expect(d === 0 || d === 1).toBe(true);
    }
  });

  it('opens with a straight run so the first turn is never a surprise', () => {
    const { win } = openWindow();
    expect(win.u[1]).toBe(1);
    expect(win.u[2]).toBe(2);
  });

  it('reports a sentinel outside the window rather than throwing', () => {
    const { win } = openWindow();
    expect(tileU(win, -5)).toBeLessThan(-1e8);
    expect(tileU(win, 99999)).toBeLessThan(-1e8);
  });
});

describe('collision', () => {
  it('accepts the centre of every tile on the path', () => {
    const { win } = openWindow();
    win.u.forEach((u, i) => {
      const v = win.base + i - u;
      expect(onPath(win, u + 0.5, v + 0.5, 1)).toBe(true);
    });
  });

  it('rejects a point one tile off the path', () => {
    const { win } = openWindow();
    // Tile 2 is on a straight +u run, so its sideways neighbour is empty.
    const u = win.u[2];
    const v = win.base + 2 - u;
    expect(onPath(win, u + 0.5, v + 1.5, 1)).toBe(false);
  });

  it('honours the narrowed band at high scores', () => {
    const { win } = openWindow();
    const w = PATH_W_MIN;
    const m = (1 - w) / 2;
    const u = win.u[2];
    const v = win.base + 2 - u;
    // Inside the band.
    expect(onPath(win, u + 0.5, v + 0.5, w)).toBe(true);
    // Outside the band but still inside the tile.
    expect(onPath(win, u + 0.5, v + m * 0.4, w)).toBe(false);
  });

  it('is more forgiving with tolerance than without', () => {
    const { win } = openWindow();
    const w = PATH_W_MIN;
    const m = (1 - w) / 2;
    const u = win.u[2];
    const v = win.base + 2 - u;
    const justOutside = v + m * 0.5;
    expect(onPath(win, u + 0.5, justOutside, w)).toBe(false);
    expect(onPathTolerant(win, u + 0.5, justOutside, w, TOL)).toBe(true);
  });
});

describe('difficulty', () => {
  it('never slows down as the score climbs', () => {
    let prev = 0;
    for (let s = 0; s <= 400; s += 5) {
      const v = speedForScore(s);
      expect(v).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = v;
    }
  });

  it('caps the speed', () => {
    const cap = SPEED_VALUES[SPEED_VALUES.length - 1];
    expect(speedForScore(10_000)).toBeCloseTo(cap);
  });

  it('keeps the path full width early, then narrows to the floor', () => {
    expect(widthForScore(0)).toBe(1);
    expect(widthForScore(50)).toBe(1);
    expect(widthForScore(10_000)).toBeCloseTo(PATH_W_MIN);
  });

  it('shortens the straight runs as it gets harder', () => {
    expect(runMaxForScore(200)).toBeLessThan(runMaxForScore(0));
  });
});

describe('a played run', () => {
  it('survives indefinitely with well-timed taps', () => {
    const r = play({ seconds: 90 });
    expect(r.died).toBe(false);
    expect(r.lostTile).toBe(0);
    expect(r.score).toBeGreaterThan(400);
    expect(r.turns).toBeGreaterThan(100);
  });

  it('keeps the ball inside the rolling window at all times', () => {
    const r = play({ seconds: 60 });
    expect(r.minBehind).toBeGreaterThanOrEqual(0);
    expect(r.minAhead).toBeGreaterThanOrEqual(AHEAD - 2);
    expect(r.maxLen).toBeLessThanOrEqual(WIN_TILES);
  });

  it('keeps spawning collectibles', () => {
    const r = play({ seconds: 60 });
    expect(r.spawnedCount).toBeGreaterThan(20);
  });

  it('survives the whole turn window, and punishes the edges', () => {
    // Mistimed on either side, the ball leaves the path — that is the game.
    expect(play({ seconds: 40, turnAt: 0.35 }).died).toBe(false);
    expect(play({ seconds: 40, turnAt: 0.65 }).died).toBe(false);
    expect(play({ seconds: 40, turnAt: 0.99 }).died).toBe(true);
  });

  it('does not tunnel through corners at top speed', () => {
    // A 24fps worst-case frame must still be sub-stepped safely.
    const r = play({ seconds: 60, dt: 1 / 24 });
    expect(r.died).toBe(false);
  });
});
