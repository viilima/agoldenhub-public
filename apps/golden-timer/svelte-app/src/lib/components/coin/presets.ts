// The coin and dice feature's fixed values: the choices, the limits of what is kept, and the timings.

/** what can be thrown: 2 is the coin, the rest are dice (d3 to d20) */
export const SIDES = [2, 3, 4, 6, 8, 10, 12, 20] as const;
export type Sides = (typeof SIDES)[number];
export type DieSize = Exclude<Sides, 2>;
export const COIN = 2;

/** coin results kept for the streak (the earlier app kept 200) */
export const HIST_MAX = 200;
/** coin flips kept with their time, for the history panel */
export const COIN_LOG_MAX = 50;
/** dice rolls kept with their time, for the stats and the history panel */
export const DICE_LOG_MAX = 200;
/** results the history panel shows */
export const LOG_SHOWN = 10;

/** the coin turns 6 to 9 whole times before it lands */
export const MIN_SPINS = 6;
export const EXTRA_SPINS = 4;
/** the die turns 2, 3 or 4 whole times */
export const DIE_MIN_TURN = 720;
export const DIE_EXTRA_TURNS = 3;

/** how long a flip / roll takes (matching the CSS transitions), and with reduced motion */
export const FLIP_MS = 1650;
export const ROLL_MS = 1300;
export const CALM_MS = 50;
/** while the die spins, it shows another number this often */
export const DIE_FLICKER_MS = 70;
/** the pause between the flips of a best of 3 */
export const BEST_OF_PAUSE_MS = 500;
/** a best of 3 is won by the first side to land this many times */
export const BEST_OF_WINS = 2;

/** how often "5 min ago" is brought up to date while the page shows */
export const AGO_REFRESH_MS = 15_000;

/** the biggest flip sound file the user may pick (it is kept in localStorage as a data URL) */
export const SOUND_MAX_BYTES = 3 * 1024 * 1024;
