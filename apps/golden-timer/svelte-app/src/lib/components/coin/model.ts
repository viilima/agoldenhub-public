// The coin and dice feature's logic: pure functions. Randomness (`random`, 0 ≤ x < 1) and the time (`now`) come in as
// arguments, and nothing here reads storage, the DOM or state.
import {
	BEST_OF_WINS,
	COIN,
	COIN_LOG_MAX,
	DICE_LOG_MAX,
	DIE_EXTRA_TURNS,
	DIE_MIN_TURN,
	EXTRA_SPINS,
	HIST_MAX,
	MIN_SPINS
} from './presets.js';
import type { CoinFlip, CoinSave, DiceSave, DieRoll, Side, Tally } from './saved.js';

/** a whole number from 0 to below `count` */
export const randomIndex = (random: () => number, count: number): number =>
	Math.min(count - 1, Math.floor(random() * count));

/** a coin side, fair */
export const flipSide = (random: () => number): Side => (random() < 0.5 ? 'H' : 'T');

/** a die's number, 1 to `sides` */
export const rollNumber = (random: () => number, sides: number): number =>
	1 + randomIndex(random, sides);

/**
 * Where the coin turns to (degrees about its vertical axis): on from `turn` by MIN_SPINS…+EXTRA_SPINS whole turns,
 * then to the face that landed (heads at 0°, tails at 180°).
 */
export function coinTurn(turn: number, side: Side, random: () => number): number {
	const base = turn + (MIN_SPINS + randomIndex(random, EXTRA_SPINS)) * 360;
	return base + (((side === 'H' ? 0 : 180) - (base % 360) + 360) % 360);
}

/** where the die turns to: two to four more whole turns */
export const dieTurn = (turn: number, random: () => number): number =>
	turn + DIE_MIN_TURN + randomIndex(random, DIE_EXTRA_TURNS) * 360;

/** a number for the spinning die to show that is not the one it shows now */
export function flickerNumber(random: () => number, sides: number, shown: number): number {
	if (sides < 2) return 1;
	const n = rollNumber(random, sides - 1);
	return n >= shown ? n + 1 : n;
}

/** the coin stats after a flip at `now`; a save without `own` (older app) starts it from the totals */
export function addFlip(coin: CoinSave, side: Side, now: number): CoinSave {
	const own: Tally = coin.own ?? { h: coin.h, t: coin.t };
	const heads = side === 'H';
	return {
		...coin,
		h: coin.h + (heads ? 1 : 0),
		t: coin.t + (heads ? 0 : 1),
		own: { h: own.h + (heads ? 1 : 0), t: own.t + (heads ? 0 : 1) },
		hist: [...coin.hist, side].slice(-HIST_MAX),
		log: [...coin.log, { r: side, t: now }].slice(-COIN_LOG_MAX)
	};
}

/** the coin stats with the newest flip marked as the one that started the timer */
export function markFlipTimer(coin: CoinSave): CoinSave {
	const last = coin.log.at(-1);
	if (!last) return coin;
	return { ...coin, log: [...coin.log.slice(0, -1), { ...last, timer: true }] };
}

/** the coin stats after "Reset stats" at `now` */
export const resetCoin = (now: number): CoinSave => ({
	h: 0,
	t: 0,
	hist: [],
	log: [],
	own: { h: 0, t: 0 },
	resetAt: now
});

export interface Streak {
	side: Side;
	count: number;
}

/** how many times in a row the newest side has come up; null before any flip */
export function streak(hist: readonly Side[]): Streak | null {
	const side = hist.at(-1);
	if (!side) return null;
	let count = 0;
	for (let i = hist.length - 1; i >= 0 && hist[i] === side; i--) count++;
	return { side, count };
}

/** the score of a best of 3 after one more flip */
export const bestOfStep = (score: Tally, side: Side): Tally =>
	side === 'H' ? { h: score.h + 1, t: score.t } : { h: score.h, t: score.t + 1 };

/** the side that has won a best of 3, or null while it goes on */
export function bestOfWinner(score: Tally): Side | null {
	if (score.h >= BEST_OF_WINS) return 'H';
	if (score.t >= BEST_OF_WINS) return 'T';
	return null;
}

/** the user's number for the die in use: 1…sides, or 0 when off (or no die is in use) */
export function pickFor(dice: DiceSave): number {
	if (dice.sides === COIN) return 0;
	const pick = dice.picks[String(dice.sides)] ?? 0;
	return pick >= 1 && pick <= dice.sides ? pick : 0;
}

/** the dice settings with `pick` (0: off) as the user's number for the die in use */
export const setPick = (dice: DiceSave, pick: number): DiceSave => ({
	...dice,
	picks: { ...dice.picks, [String(dice.sides)]: pick }
});

/** the dice settings after a roll */
export const addRoll = (dice: DiceSave, roll: DieRoll): DiceSave => ({
	...dice,
	log: [...dice.log, roll].slice(-DICE_LOG_MAX)
});

/** "Reset stats" with a die in use: forgets that die size's rolls, keeps the others */
export const clearDie = (dice: DiceSave): DiceSave => ({
	...dice,
	log: dice.log.filter((roll) => roll.d !== dice.sides)
});

/** the newest roll of the die in use, if any */
export const lastRoll = (dice: DiceSave): DieRoll | undefined =>
	dice.log.findLast((roll) => roll.d === dice.sides);

export interface DiceStats {
	rolls: number;
	/** how often the user's number came up; null when there is no number */
	hits: number | null;
	/** the mean of the rolls; null before the first */
	average: number | null;
}

/** the stats of the die in use; `pick` is the user's number (0: none) */
export function diceStats(dice: DiceSave, pick: number): DiceStats {
	const mine = dice.log.filter((roll) => roll.d === dice.sides);
	return {
		rolls: mine.length,
		hits: pick ? mine.filter((roll) => roll.n === pick).length : null,
		average: mine.length ? mine.reduce((sum, roll) => sum + roll.n, 0) / mine.length : null
	};
}

/** one row of the history: a coin flip or a dice roll */
export type LogEntry = CoinFlip | DieRoll;

export const isRoll = (entry: LogEntry): entry is DieRoll => 'd' in entry;

/** the newest `count` flips and rolls together, newest first */
export function recentLog(
	coin: readonly CoinFlip[],
	dice: readonly DieRoll[],
	count: number
): LogEntry[] {
	return [...coin, ...dice]
		.sort((a, b) => a.t - b.t)
		.slice(-count)
		.reverse();
}

/** a stable key for a history row: the time, and what it was */
export const entryKey = (entry: LogEntry): string =>
	isRoll(entry) ? `${entry.t}-d${entry.d}-${entry.n}` : `${entry.t}-${entry.r}`;

/** how long ago, in the words of the feature's texts */
export interface AgoWords {
	now: string;
	seconds: (s: number) => string;
	minutes: (m: number) => string;
	hours: (h: number, m: number) => string;
	days: (d: number) => string;
}

/** "just now", "12 s ago", "5 min ago", "2 h 3 min ago", "3 days ago" */
export function agoText(t: number, now: number, words: AgoWords): string {
	const s = Math.max(0, Math.round((now - t) / 1000));
	if (s < 10) return words.now;
	if (s < 60) return words.seconds(s);
	const m = Math.floor(s / 60);
	if (m < 60) return words.minutes(m);
	const h = Math.floor(m / 60);
	if (h < 24) return words.hours(h, m % 60);
	return words.days(Math.floor(h / 24));
}

/** the clock time of `t` with seconds, and its date too when it is not the day of `now` */
export function clockText(t: number, now: number, locale?: string): string {
	const date = new Date(t);
	const time = date.toLocaleTimeString(locale, {
		hour: 'numeric',
		minute: '2-digit',
		second: '2-digit'
	});
	if (date.toDateString() === new Date(now).toDateString()) return time;
	return `${date.toLocaleDateString(locale, { month: 'short', day: 'numeric' })}, ${time}`;
}
