// What the coin and dice feature keeps on this device, in the keys and shapes the earlier aGoldenTimer wrote, and the
// parsers that turn a stored value (unknown: older app, broken storage, nothing) into a valid one. Never throws.
import { asNumber, asString, isRecord } from '@agoldenhub/types';
import {
	COIN,
	COIN_LOG_MAX,
	DICE_LOG_MAX,
	type DieSize,
	HIST_MAX,
	SIDES,
	type Sides
} from './presets.js';

export const COIN_KEY = 'ff.coin';
export const DICE_KEY = 'ff.dice';
export const CALL_KEY = 'ff.call';
/** raw strings, not JSON */
export const SOUND_KEY = 'ff.sound';
export const SOUND_NAME_KEY = 'ff.soundName';

export type Side = 'H' | 'T';
/** the side the user called; '' when the call is off */
export type Call = '' | Side;

export interface Tally {
	h: number;
	t: number;
}

/** one coin flip in the history: its side, when (epoch ms), and whether it started the timer */
export interface CoinFlip {
	r: Side;
	t: number;
	timer?: true;
}

export interface CoinSave {
	/** every flip on every device (the earlier app synced these) */
	h: number;
	t: number;
	/** newest last, at most HIST_MAX */
	hist: Side[];
	/** newest last, at most COIN_LOG_MAX */
	log: CoinFlip[];
	/** this device's own flips */
	own?: Tally;
	/** when the stats were last reset (epoch ms) */
	resetAt?: number;
}

/** one dice roll: the die, the number, when, whether it was the user's number and whether it started the timer */
export interface DieRoll {
	d: DieSize;
	n: number;
	t: number;
	hit?: true;
	timer?: true;
}

export interface DiceSave {
	/** what is thrown now: 2 is the coin */
	sides: Sides;
	/** the user's number per die size ("6": 3); 0 or missing is off */
	picks: Record<string, number>;
	/** newest last, at most DICE_LOG_MAX */
	log: DieRoll[];
}

const COIN_FIELDS = ['h', 't', 'hist', 'log', 'own', 'resetAt'] as const;
const DICE_FIELDS = ['sides', 'picks', 'log'] as const;

export const emptyCoin = (): CoinSave => ({ h: 0, t: 0, hist: [], log: [] });
export const emptyDice = (): DiceSave => ({ sides: COIN, picks: {}, log: [] });

const isSide = (value: unknown): value is Side => value === 'H' || value === 'T';
const count = (value: unknown): number => Math.max(0, Math.floor(asNumber(value)));

function parseTally(value: unknown): Tally | undefined {
	return isRecord(value) ? { h: count(value['h']), t: count(value['t']) } : undefined;
}

function parseCoinFlip(value: unknown): CoinFlip | null {
	if (!isRecord(value) || !isSide(value['r'])) return null;
	const t = asNumber(value['t'], NaN);
	if (Number.isNaN(t)) return null;
	return value['timer'] === true ? { r: value['r'], t, timer: true } : { r: value['r'], t };
}

export function parseCoin(value: unknown): CoinSave {
	if (!isRecord(value)) return emptyCoin();
	const hist = Array.isArray(value['hist']) ? value['hist'].filter(isSide).slice(-HIST_MAX) : [];
	const log = Array.isArray(value['log'])
		? value['log']
				.map(parseCoinFlip)
				.filter((flip) => flip !== null)
				.slice(-COIN_LOG_MAX)
		: [];
	const coin: CoinSave = { h: count(value['h']), t: count(value['t']), hist, log };
	const own = parseTally(value['own']);
	if (own) coin.own = own;
	const resetAt = asNumber(value['resetAt'], NaN);
	if (!Number.isNaN(resetAt)) coin.resetAt = resetAt;
	return coin;
}

export const isSides = (value: unknown): value is Sides => SIDES.some((sides) => sides === value);
const isDieSize = (value: unknown): value is DieSize => isSides(value) && value !== COIN;

function parseDieRoll(value: unknown): DieRoll | null {
	if (!isRecord(value)) return null;
	const d = value['d'];
	const n = value['n'];
	const t = asNumber(value['t'], NaN);
	if (!isDieSize(d) || typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > d) return null;
	if (Number.isNaN(t)) return null;
	const roll: DieRoll = { d, n, t };
	if (value['hit'] === true) roll.hit = true;
	if (value['timer'] === true) roll.timer = true;
	return roll;
}

export function parseDice(value: unknown): DiceSave {
	if (!isRecord(value)) return emptyDice();
	const sides = Number(value['sides']);
	const picks: Record<string, number> = {};
	const savedPicks = value['picks'];
	if (isRecord(savedPicks)) {
		for (const [size, pick] of Object.entries(savedPicks)) {
			const n = Number(pick);
			if (isDieSize(Number(size)) && Number.isInteger(n) && n >= 0) picks[size] = n;
		}
	}
	const log = Array.isArray(value['log'])
		? value['log']
				.map(parseDieRoll)
				.filter((roll) => roll !== null)
				.slice(-DICE_LOG_MAX)
		: [];
	return { sides: isSides(sides) ? sides : COIN, picks, log };
}

export function parseCall(value: unknown): Call {
	return isSide(value) ? value : '';
}

/** a picked flip sound: a data URL, or '' for the built-in one */
export function parseSound(value: unknown): string {
	const sound = asString(value);
	return sound.startsWith('data:') ? sound : '';
}

/**
 * The fields of a stored value this feature does not know (written by another version), so that writing it back
 * keeps them.
 */
function unknownFields(stored: unknown, known: readonly string[]): Record<string, unknown> {
	if (!isRecord(stored)) return {};
	return Object.fromEntries(Object.entries(stored).filter(([key]) => !known.includes(key)));
}

export const coinExtras = (stored: unknown): Record<string, unknown> =>
	unknownFields(stored, COIN_FIELDS);
export const diceExtras = (stored: unknown): Record<string, unknown> =>
	unknownFields(stored, DICE_FIELDS);
