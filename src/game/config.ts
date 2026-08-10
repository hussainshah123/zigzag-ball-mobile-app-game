/**
 * Gameplay tuning. Everything here is a plain number so it can be captured by
 * worklets running on the UI thread.
 *
 * ── World model ────────────────────────────────────────────────────────────
 * The playfield lives in (u, v) tile space. The ball always travels along +u or
 * +v, and a tap swaps the axis — that is the whole zigzag. Tile k satisfies
 * u + v = k, so the entire path is just an array of u values indexed by k, which
 * makes both collision and rendering O(1) lookups.
 *
 * Screen projection is an isometric shear:
 *   x = (u - v) * K
 *   y = (u + v) * K * ISO
 */

/** Vertical squash of the isometric projection. */
export const ISO = 0.6;

/** Tiles kept in the rolling window (must exceed AHEAD + BEHIND). */
export const WIN_TILES = 52;
/** Tiles generated in front of the ball. */
export const AHEAD = 26;
/** Tiles retained behind the ball. */
export const BEHIND = 18;

/** Ball radius, in tiles. */
export const BALL_R_U = 0.3;
/** Ball radius on screen, as a fraction of K. */
export const BALL_R_K = 0.32;
/**
 * Radians of spin per tile travelled — rolling without slipping.
 * screen distance per tile = K * sqrt(1 + ISO^2) ≈ 1.166K, radius = 0.32K.
 */
export const ROLL_RATE = 3.64;
/** How far off the path centre the ball can stray before it falls, in tiles. */
export const TOL = 0.1;

/** Slab extrusion depth, as a fraction of K (screen pixels). */
export const DEPTH_K = 0.46;
/** Where the ball sits on screen: fraction of width / height. */
export const ANCHOR_X = 0.5;
export const ANCHOR_Y = 0.44;
/** Camera smoothing rates (per second, exponential). */
export const CAM_LAG_X = 3.2;
export const CAM_LAG_Y = 9.5;
/** Ball must stay inside this fraction of the width from centre. */
export const CAM_MAX_OFF_X = 0.3;

/** Path run lengths, in tiles. */
export const RUN_MIN = 2;
export const RUN_MAX_EASY = 7;
export const RUN_MAX_HARD = 4;

/** Difficulty curve: score breakpoints and the speed (tiles/sec) at each. */
export const SPEED_STOPS = [0, 20, 50, 100, 200];
export const SPEED_VALUES = [4.4, 5.6, 6.9, 8.2, 9.4];
/** How fast the ball eases onto a new target speed. */
export const SPEED_EASE = 2.4;

/** Path narrows between these scores, from 1 tile wide down to PATH_W_MIN. */
export const NARROW_FROM = 80;
export const NARROW_TO = 170;
export const PATH_W_MIN = 0.78;

/** Item types. */
export const IT_GEM = 0;
export const IT_SHIELD = 1;
export const IT_MAGNET = 2;
export const IT_SLOW = 3;
export const IT_DOUBLE = 4;

/** Tiles between item spawns. */
export const ITEM_GAP_MIN = 6;
export const ITEM_GAP_MAX = 13;
/** Chance an item is a plain gem rather than a power-up. */
export const GEM_CHANCE = 0.82;
/** First tile that may hold an item (keeps the start clean). */
export const ITEM_FIRST_K = 8;

/** Pickup radius, in tiles. */
export const PICK_R = 0.52;
/** Pickup radius while the magnet is running. */
export const MAGNET_R = 3.0;

/** Power-up durations, in seconds. */
export const T_MAGNET = 7;
export const T_SLOW = 5;
export const T_DOUBLE = 9;
/** Speed multiplier while slow motion is active. */
export const SLOW_MUL = 0.55;

/** Death animation. */
export const FALL_G = 2600;
export const FALL_TIME = 0.78;

/** Particles per burst. */
export const BURST_N = 18;
export const BURST_LIFE = 0.75;

/** Comet trail length, in tiles. */
export const TRAIL_U = 2.4;

/** Longest frame the simulation will accept (prevents tunnelling on a stall). */
export const MAX_DT = 1 / 24;
/** Collision is sampled at least this often, in tiles. */
export const SUBSTEP_U = 0.18;

/** Phases. */
export const PHASE_READY = 0;
export const PHASE_PLAY = 1;
export const PHASE_FALL = 2;
export const PHASE_DEAD = 3;

/** Tiles of straight runway before the first turn. */
export const START_RUN = 4;
