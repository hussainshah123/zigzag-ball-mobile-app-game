/**
 * The game loop.
 *
 * Everything runs inside a single `useFrameCallback` worklet on the UI thread:
 * simulation, path generation, collision, pickups and camera. React never
 * re-renders during play, and the JS thread is only touched for sound and for
 * the game-over hand-off. Skia reads the same shared values straight from the UI
 * thread, so a JS stall cannot stutter the animation.
 */
import { useCallback, useMemo, useRef } from 'react';
import {
  useFrameCallback,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { playSfx } from '../audio/sfx';
import {
  AHEAD,
  ANCHOR_X,
  ANCHOR_Y,
  BEHIND,
  BURST_LIFE,
  CAM_LAG_X,
  CAM_LAG_Y,
  CAM_MAX_OFF_X,
  FALL_G,
  FALL_TIME,
  ISO,
  IT_DOUBLE,
  IT_GEM,
  IT_MAGNET,
  IT_SHIELD,
  IT_SLOW,
  MAGNET_R,
  MAX_DT,
  PHASE_DEAD,
  PHASE_FALL,
  PHASE_PLAY,
  PHASE_READY,
  PICK_R,
  ROLL_RATE,
  SLOW_MUL,
  SPEED_EASE,
  SUBSTEP_U,
  TOL,
  T_DOUBLE,
  T_MAGNET,
  T_SLOW,
  WIN_TILES,
} from './config';
import {
  axisAt,
  clamp,
  growPath,
  initialPath,
  onPathTolerant,
  projX,
  projY,
  smoothing,
  speedForScore,
  tileU,
  widthForScore,
  type Item,
  type PathWindow,
} from './engine';

export type RunOutcome = {
  score: number;
  gems: number;
  turns: number;
  powerUps: number;
};

export type GameState = {
  /** Always-advancing seconds, used by idle animations. */
  clock: SharedValue<number>;
  phase: SharedValue<number>;

  /** Ball position in tile space. */
  bu: SharedValue<number>;
  bv: SharedValue<number>;
  /** 0 = travelling +u, 1 = travelling +v. */
  axis: SharedValue<number>;
  prevAxis: SharedValue<number>;
  /** Tile-space position of the most recent turn (drives the trail). */
  turnU: SharedValue<number>;
  turnV: SharedValue<number>;
  roll: SharedValue<number>;
  speed: SharedValue<number>;

  /** Ball position on screen, in px. */
  ballX: SharedValue<number>;
  ballY: SharedValue<number>;
  ballScale: SharedValue<number>;
  ballAlpha: SharedValue<number>;

  score: SharedValue<number>;
  gemsRun: SharedValue<number>;
  turns: SharedValue<number>;
  powerUps: SharedValue<number>;

  path: SharedValue<PathWindow>;
  pathW: SharedValue<number>;
  items: SharedValue<Item[]>;

  camX: SharedValue<number>;
  camY: SharedValue<number>;

  shield: SharedValue<number>;
  magnetT: SharedValue<number>;
  slowT: SharedValue<number>;
  dblT: SharedValue<number>;
  flashT: SharedValue<number>;

  /** Crash burst: seconds since spawn, or -1 when idle. */
  burstT: SharedValue<number>;
  burstX: SharedValue<number>;
  burstY: SharedValue<number>;
  /** Pickup sparkle. */
  sparkT: SharedValue<number>;
  sparkX: SharedValue<number>;
  sparkY: SharedValue<number>;
  sparkKind: SharedValue<number>;
};

export type GameApi = {
  state: GameState;
  /** Screen geometry the renderer needs. */
  geom: { width: number; height: number; K: number; anchorX: number; anchorY: number };
  /** Tap: starts the run, then flips direction. Safe to call from a worklet. */
  turn: () => void;
  /** Continue the current run after a death (ad reward). */
  revive: () => void;
  /** Rewind everything for a fresh run. */
  reset: () => void;
  setActive: (on: boolean) => void;
};

export function useGame(opts: {
  width: number;
  height: number;
  K: number;
  onDead: (outcome: RunOutcome) => void;
}): GameApi {
  const { width, height, K, onDead } = opts;

  const anchorX = width * ANCHOR_X;
  const anchorY = height * ANCHOR_Y;

  const clock = useSharedValue(0);
  const phase = useSharedValue(PHASE_READY);

  const bu = useSharedValue(0.5);
  const bv = useSharedValue(0.5);
  const axis = useSharedValue(0);
  const prevAxis = useSharedValue(0);
  const turnU = useSharedValue(0.5);
  const turnV = useSharedValue(0.5);
  const roll = useSharedValue(0);
  const speed = useSharedValue(speedForScore(0));

  const ballX = useSharedValue(anchorX);
  const ballY = useSharedValue(anchorY);
  const ballScale = useSharedValue(1);
  const ballAlpha = useSharedValue(1);

  const score = useSharedValue(0);
  const gemsRun = useSharedValue(0);
  const turns = useSharedValue(0);
  const powerUps = useSharedValue(0);
  const tilesPassed = useSharedValue(0);

  const path = useSharedValue<PathWindow>(initialPath());
  const pathW = useSharedValue(1);
  const items = useSharedValue<Item[]>([]);

  const camX = useSharedValue(0);
  const camY = useSharedValue(K * ISO);

  const shield = useSharedValue(0);
  const magnetT = useSharedValue(0);
  const slowT = useSharedValue(0);
  const dblT = useSharedValue(0);
  const flashT = useSharedValue(0);

  const burstT = useSharedValue(-1);
  const burstX = useSharedValue(0);
  const burstY = useSharedValue(0);
  const sparkT = useSharedValue(-1);
  const sparkX = useSharedValue(0);
  const sparkY = useSharedValue(0);
  const sparkKind = useSharedValue(0);

  const fallT = useSharedValue(0);
  const fallVX = useSharedValue(0);
  const fallVY = useSharedValue(0);
  const fallOX = useSharedValue(0);
  const fallOY = useSharedValue(0);

  // Keep the latest callback without re-workletising the frame callback.
  const deadRef = useRef(onDead);
  deadRef.current = onDead;
  const notifyDead = useCallback((outcome: RunOutcome) => {
    deadRef.current(outcome);
  }, []);

  const state = useMemo<GameState>(
    () => ({
      clock,
      phase,
      bu,
      bv,
      axis,
      prevAxis,
      turnU,
      turnV,
      roll,
      speed,
      ballX,
      ballY,
      ballScale,
      ballAlpha,
      score,
      gemsRun,
      turns,
      powerUps,
      path,
      pathW,
      items,
      camX,
      camY,
      shield,
      magnetT,
      slowT,
      dblT,
      flashT,
      burstT,
      burstX,
      burstY,
      sparkT,
      sparkX,
      sparkY,
      sparkKind,
    }),
    // Shared values are stable for the lifetime of the hook.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const frame = useFrameCallback(info => {
    'worklet';
    const raw = (info.timeSincePreviousFrame ?? 16.7) / 1000;
    const dt = Math.min(raw > 0 ? raw : 1 / 60, MAX_DT);
    clock.value += dt;

    // Timers that keep running regardless of phase.
    if (flashT.value > 0) flashT.value = Math.max(0, flashT.value - dt);
    if (burstT.value >= 0) {
      const t = burstT.value + dt;
      burstT.value = t > BURST_LIFE ? -1 : t;
    }
    if (sparkT.value >= 0) {
      const t = sparkT.value + dt;
      sparkT.value = t > BURST_LIFE ? -1 : t;
    }

    const ph = phase.value;
    if (ph === PHASE_DEAD) return;

    if (ph === PHASE_FALL) {
      fallT.value += dt;
      fallVY.value += FALL_G * dt;
      fallOX.value += fallVX.value * dt;
      fallOY.value += fallVY.value * dt;
      const p = clamp(fallT.value / FALL_TIME, 0, 1);
      ballScale.value = 1 - 0.35 * p * p;
      ballAlpha.value = 1 - p * p * 0.9;
      ballX.value = anchorX + projX(bu.value, bv.value, K) - camX.value + fallOX.value;
      ballY.value = anchorY + projY(bu.value, bv.value, K) - camY.value + fallOY.value;
      if (fallT.value >= FALL_TIME) {
        phase.value = PHASE_DEAD;
        scheduleOnRN(notifyDead, {
          score: score.value,
          gems: gemsRun.value,
          turns: turns.value,
          powerUps: powerUps.value,
        });
      }
      return;
    }

    // ── power-up timers ────────────────────────────────────────────────────
    if (magnetT.value > 0) magnetT.value = Math.max(0, magnetT.value - dt);
    if (slowT.value > 0) slowT.value = Math.max(0, slowT.value - dt);
    if (dblT.value > 0) dblT.value = Math.max(0, dblT.value - dt);

    const win = path.value;
    const w = pathW.value;

    let u = bu.value;
    let v = bv.value;
    let dead = false;
    let moved = 0;

    if (ph === PHASE_PLAY) {
      // ── speed ────────────────────────────────────────────────────────────
      const target = speedForScore(score.value) * (slowT.value > 0 ? SLOW_MUL : 1);
      speed.value += (target - speed.value) * smoothing(SPEED_EASE, dt);
      pathW.value = widthForScore(score.value);

      // ── advance, sub-stepped so fast frames cannot tunnel a corner ───────
      moved = speed.value * dt;
      const ax = axis.value;
      const steps = Math.max(1, Math.ceil(moved / SUBSTEP_U));
      const step = moved / steps;

      for (let s = 0; s < steps; s++) {
        if (ax === 0) u += step;
        else v += step;

        if (!onPathTolerant(win, u, v, w, TOL)) {
          if (shield.value === 1) {
            // Shield: burn it, snap back to the middle of the path, keep going.
            shield.value = 0;
            const k = Math.round(u + v);
            const su = tileU(win, k);
            if (su > -1e8) {
              u = su + 0.5;
              v = k - su + 0.5;
              const na = axisAt(win, k, su);
              axis.value = na;
              prevAxis.value = na;
              turnU.value = u;
              turnV.value = v;
              flashT.value = 0.45;
              sparkT.value = 0;
              sparkKind.value = 2;
              sparkX.value = anchorX + projX(u, v, K) - camX.value;
              sparkY.value = anchorY + projY(u, v, K) - camY.value;
              scheduleOnRN(playSfx, 'power');
            } else {
              dead = true;
            }
          } else {
            dead = true;
          }
          break;
        }
      }

      bu.value = u;
      bv.value = v;
      roll.value = (roll.value + (ax === 0 ? moved : -moved) * ROLL_RATE) % (Math.PI * 2);
    }

    // Path generation also runs during READY so the runway is on screen before
    // the first tap. Only PHASE_READY and PHASE_PLAY reach this point.
    if (!dead) {
      const ballK = u + v;

      // ── extend the path ────────────────────────────────────────────────
      const spawned: Item[] = [];
      const next = growPath(
        win,
        Math.ceil(ballK) + AHEAD,
        Math.floor(ballK) - BEHIND,
        score.value,
        WIN_TILES,
        spawned,
      );
      if (next !== null) {
        path.value = next;
        if (spawned.length > 0) {
          const cur = items.value;
          const live: Item[] = [];
          const minK = Math.floor(ballK) - 4;
          for (let i = 0; i < cur.length; i++) {
            if (cur[i].k >= minK) live.push(cur[i]);
          }
          for (let i = 0; i < spawned.length; i++) live.push(spawned[i]);
          items.value = live;
        }
      }

      // ── pickups ────────────────────────────────────────────────────────
      const its = items.value;
      // The magnet widens the reach for gems only — power-ups are still picked
      // up by touch, which is what the renderer draws.
      const gemR = magnetT.value > 0 ? MAGNET_R : PICK_R;
      let taken: Item[] | null = null;
      for (let i = 0; i < its.length; i++) {
        const it = its[i];
        if (it.taken === 1) continue;
        const reach = it.type === IT_GEM ? gemR : PICK_R;
        const du = it.u + 0.5 - u;
        const dv = it.v + 0.5 - v;
        if (du * du + dv * dv > reach * reach) continue;

        if (taken === null) taken = its.slice();
        taken[i] = { k: it.k, u: it.u, v: it.v, type: it.type, taken: 1 };

        sparkT.value = 0;
        sparkX.value = anchorX + projX(it.u + 0.5, it.v + 0.5, K) - camX.value;
        sparkY.value = anchorY + projY(it.u + 0.5, it.v + 0.5, K) - camY.value;

        if (it.type === IT_GEM) {
          gemsRun.value += 1;
          sparkKind.value = 1;
          scheduleOnRN(playSfx, 'gem');
        } else {
          powerUps.value += 1;
          sparkKind.value = 2;
          if (it.type === IT_SHIELD) shield.value = 1;
          else if (it.type === IT_MAGNET) magnetT.value = T_MAGNET;
          else if (it.type === IT_SLOW) slowT.value = T_SLOW;
          else if (it.type === IT_DOUBLE) dblT.value = T_DOUBLE;
          scheduleOnRN(playSfx, 'power');
        }
      }
      if (taken !== null) items.value = taken;

      // ── score ──────────────────────────────────────────────────────────
      const travelled = Math.floor(u + v - 1);
      if (travelled > tilesPassed.value) {
        const gained = travelled - tilesPassed.value;
        tilesPassed.value = travelled;
        score.value += gained * (dblT.value > 0 ? 2 : 1);
      }
    }

    // ── camera ───────────────────────────────────────────────────────────
    const bx = projX(u, v, K);
    const by = projY(u, v, K);
    if (!dead) {
      camX.value += (bx - camX.value) * smoothing(CAM_LAG_X, dt);
      camY.value += (by - camY.value) * smoothing(CAM_LAG_Y, dt);
      const maxOff = width * CAM_MAX_OFF_X;
      camX.value = clamp(camX.value, bx - maxOff, bx + maxOff);
    }

    ballX.value = anchorX + bx - camX.value;
    ballY.value = anchorY + by - camY.value;

    if (dead) {
      phase.value = PHASE_FALL;
      fallT.value = 0;
      fallOX.value = 0;
      fallOY.value = 0;
      // Keep drifting the way it was travelling, then arc down.
      fallVX.value = (axis.value === 0 ? 1 : -1) * speed.value * K * 0.55;
      fallVY.value = -260;
      burstT.value = 0;
      burstX.value = ballX.value;
      burstY.value = ballY.value;
      scheduleOnRN(playSfx, 'crash');
    }
  }, true);

  const turn = useCallback(() => {
    'worklet';
    const ph = phase.value;
    if (ph === PHASE_READY) {
      phase.value = PHASE_PLAY;
      scheduleOnRN(playSfx, 'tap');
      return;
    }
    if (ph !== PHASE_PLAY) return;
    prevAxis.value = axis.value;
    turnU.value = bu.value;
    turnV.value = bv.value;
    axis.value = axis.value === 0 ? 1 : 0;
    turns.value += 1;
    scheduleOnRN(playSfx, 'tap');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Put the ball back after a death — the "continue" reward.
   *
   * The run keeps its score, gems and generated path; the ball is re-centred on
   * the tile it died at, handed a shield, and parked in READY so the player
   * resumes on their own tap instead of being dropped straight back into
   * whatever killed them.
   */
  const revive = useCallback(() => {
    scheduleOnUI(() => {
      'worklet';
      const win = path.value;
      const k = Math.round(bu.value + bv.value);
      const su = tileU(win, k);
      if (su > -1e8) {
        bu.value = su + 0.5;
        bv.value = k - su + 0.5;
        const na = axisAt(win, k, su);
        axis.value = na;
        prevAxis.value = na;
        turnU.value = bu.value;
        turnV.value = bv.value;
      }

      shield.value = 1;
      speed.value = speedForScore(score.value);
      ballScale.value = 1;
      ballAlpha.value = 1;
      fallT.value = 0;
      fallVX.value = 0;
      fallVY.value = 0;
      fallOX.value = 0;
      fallOY.value = 0;
      burstT.value = -1;
      flashT.value = 0.5;
      phase.value = PHASE_READY;

      // Snap the camera so the ball is back under the anchor immediately.
      camX.value = projX(bu.value, bv.value, K);
      camY.value = projY(bu.value, bv.value, K);
      ballX.value = anchorX;
      ballY.value = anchorY;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [K, anchorX, anchorY]);

  const reset = useCallback(() => {
    phase.value = PHASE_READY;
    bu.value = 0.5;
    bv.value = 0.5;
    axis.value = 0;
    prevAxis.value = 0;
    turnU.value = 0.5;
    turnV.value = 0.5;
    roll.value = 0;
    speed.value = speedForScore(0);
    score.value = 0;
    gemsRun.value = 0;
    turns.value = 0;
    powerUps.value = 0;
    tilesPassed.value = 0;
    // Generate the opening stretch up front: the first frame then has a full
    // runway to draw and to collide against, instead of a single tile.
    const spawned: Item[] = [];
    const start = growPath(initialPath(), AHEAD, -BEHIND, 0, WIN_TILES, spawned);
    path.value = start ?? initialPath();
    items.value = spawned;
    pathW.value = 1;
    camX.value = projX(0.5, 0.5, K);
    camY.value = projY(0.5, 0.5, K);
    ballX.value = anchorX;
    ballY.value = anchorY;
    ballScale.value = 1;
    ballAlpha.value = 1;
    shield.value = 0;
    magnetT.value = 0;
    slowT.value = 0;
    dblT.value = 0;
    flashT.value = 0;
    burstT.value = -1;
    sparkT.value = -1;
    fallT.value = 0;
    fallVX.value = 0;
    fallVY.value = 0;
    fallOX.value = 0;
    fallOY.value = 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [K, anchorX, anchorY]);

  const setActive = useCallback((on: boolean) => frame.setActive(on), [frame]);

  return {
    state,
    geom: { width, height, K, anchorX, anchorY },
    turn,
    revive,
    reset,
    setActive,
  };
}
