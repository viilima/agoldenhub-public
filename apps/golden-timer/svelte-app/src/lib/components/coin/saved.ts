// What the coin and dice feature keeps on this device, in the keys and shapes the earlier aGoldenTimer wrote, and the
// parsers that turn a stored value (unknown: older app, broken storage, nothing) into a valid one. Never throws.
import { type Saved, savedFrom, savedList, savedNumber, savedRecord } from '@agoldenhub/page';
import { asString, isRecord } from '@agoldenhub/types';
import * as v from 'valibot';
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
/** a whole number of flips, 0 or more */
const Count: Saved<number> = v.fallback(
	v.pipe(
		savedNumber(),
		v.transform((n) => Math.max(0, Math.floor(n)))
	),
	0
);
const Time = v.pipe(v.number(), v.finite());
/** the newest `max` items of a stored list that `item` reads */
const newest = <T>(item: Saved<T>, max: number): Saved<T[]> =>
	v.fallback(
		v.pipe(
			savedList(item),
			v.transform((items) => items.slice(-max))
		),
		() => []
	);

const TallySchema: Saved<Tally> = v.pipe(savedRecord, v.object({ h: Count, t: Count }));

const CoinFlipSchema: Saved<CoinFlip> = v.pipe(
	savedRecord,
	v.object({ r: v.custom<Side>(isSide), t: Time, timer: v.optional(v.unknown()) }),
	v.transform(({ r, t, timer }) => (timer === true ? { r, t, timer: true as const } : { r, t }))
);

const CoinSchema: Saved<CoinSave> = v.fallback(
	v.pipe(
		savedRecord,
		v.object({
			h: Count,
			t: Count,
			hist: v.fallback(
				v.pipe(
					v.array(v.unknown()),
					v.transform((hist) => hist.filter(isSide).slice(-HIST_MAX))
				),
				() => []
			),
			log: newest(CoinFlipSchema, COIN_LOG_MAX),
			own: v.optional(v.unknown()),
			resetAt: v.optional(v.unknown())
		}),
		v.transform(({ own, resetAt, ...counts }) => {
			const coin: CoinSave = counts;
			const tally = v.safeParse(TallySchema, own);
			if (tally.success) coin.own = tally.output;
			const reset = v.safeParse(Time, resetAt);
			if (reset.success) coin.resetAt = reset.output;
			return coin;
		})
	),
	emptyCoin
);

export const parseCoin = (value: unknown): CoinSave => v.parse(CoinSchema, value);

export const isSides = (value: unknown): value is Sides => SIDES.some((sides) => sides === value);
const isDieSize = (value: unknown): value is DieSize => isSides(value) && value !== COIN;

const DieRollSchema: Saved<DieRoll> = v.pipe(
	savedRecord,
	v.object({
		d: v.custom<DieSize>(isDieSize),
		n: v.pipe(v.number(), v.integer(), v.minValue(1)),
		t: Time,
		hit: v.optional(v.unknown()),
		timer: v.optional(v.unknown())
	}),
	v.check(({ d, n }) => n <= d),
	v.transform(({ hit, timer, ...roll }) => {
		const out: DieRoll = roll;
		if (hit === true) out.hit = true;
		if (timer === true) out.timer = true;
		return out;
	})
);

const DiceSchema: Saved<DiceSave> = v.fallback(
	v.pipe(
		savedRecord,
		v.object({
			// a number, or what Number() makes of it ("6")
			sides: savedFrom((value) => {
				const sides = Number(value);
				return isSides(sides) ? sides : COIN;
			}, COIN),
			picks: savedFrom(
				(value) => {
					const picks: Record<string, number> = {};
					if (isRecord(value))
						for (const [size, pick] of Object.entries(value)) {
							const n = Number(pick);
							if (isDieSize(Number(size)) && Number.isInteger(n) && n >= 0) picks[size] = n;
						}
					return picks;
				},
				() => ({})
			),
			log: newest(DieRollSchema, DICE_LOG_MAX)
		})
	),
	emptyDice
);

export const parseDice = (value: unknown): DiceSave => v.parse(DiceSchema, value);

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
