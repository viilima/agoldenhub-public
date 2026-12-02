// What the random timer keeps on this device, under the keys the earlier aGoldenTimer used (all JSON):
//
//   ff.timer3     { minM, minS, maxM, maxS, repeat, hide }: the range (written as text, as the inputs gave it) and
//                 auto-repeat (`hide` is a copy; ff.hide is what counts)
//   ff.hide       boolean: keep the time secret
//   ff.auto       boolean: start the timer when you win your call
//   ff.autoOffV2  true once ff.auto was turned off for everyone (winning a call used to start the timer by default)
//   ff.rnd        { state, endAt, remain, total, log, owner, rounds } while it runs or is paused, else null
import { asNumber, asString, isRecord } from '@agoldenhub/types';
import { normalize } from './model.js';
import { DEFAULT_RANGE } from './presets.js';

export const RANGE_KEY = 'ff.timer3';
export const HIDE_KEY = 'ff.hide';
export const AUTO_KEY = 'ff.auto';
export const AUTO_OFF_KEY = 'ff.autoOffV2';
export const RUN_KEY = 'ff.rnd';

export interface RangeSettings {
	readonly minM: number;
	readonly minS: number;
	readonly maxM: number;
	readonly maxS: number;
	readonly repeat: boolean;
}

/** a number, or a number written as text (an input's value); else undefined */
function numberish(value: unknown): number | undefined {
	const number =
		typeof value === 'number'
			? value
			: typeof value === 'string' && value.trim() !== ''
				? Number(value)
				: NaN;
	return Number.isFinite(number) ? number : undefined;
}

/** each part the stored one or its default; minutes and seconds tidied (90 s → 1 min 30 s) */
export function parseRange(saved: unknown): RangeSettings {
	const part = (key: keyof typeof DEFAULT_RANGE): number =>
		numberish(isRecord(saved) ? saved[key] : undefined) ?? DEFAULT_RANGE[key];
	const shortest = normalize(part('minM'), part('minS'));
	const longest = normalize(part('maxM'), part('maxS'));
	return {
		minM: shortest.minutes,
		minS: shortest.seconds,
		maxM: longest.minutes,
		maxS: longest.seconds,
		repeat: isRecord(saved) && saved['repeat'] === true
	};
}

/** the shape the earlier app wrote: the numbers as text, and `hide` with them */
export function rangeToSave(range: RangeSettings, hide: boolean): Record<string, unknown> {
	return {
		hide,
		repeat: range.repeat,
		minM: String(range.minM),
		minS: String(range.minS),
		maxM: String(range.maxM),
		maxS: String(range.maxS)
	};
}

export const parseHide = (saved: unknown): boolean => saved === true;
export const parseAuto = (saved: unknown): boolean => saved === true;

export interface SavedRun {
	readonly state: 'running' | 'paused';
	/** when it rings (running) */
	readonly endAt: number;
	/** ms left (paused) */
	readonly remain: number;
	/** its whole length, ms */
	readonly total: number;
	/** its entry in the timer log (written by the log, later), kept as it is */
	readonly log: string | null;
	/** the device that started it (sync), kept as it is */
	readonly owner: string | null;
	readonly rounds: number;
}

/** a running or paused timer, or null (nothing running, or something that makes no sense) */
export function parseRun(saved: unknown): SavedRun | null {
	if (!isRecord(saved)) return null;
	const state = saved['state'];
	if (state !== 'running' && state !== 'paused') return null;
	const total = asNumber(saved['total']);
	const endAt = asNumber(saved['endAt']);
	const remain = asNumber(saved['remain']);
	if (total <= 0) return null;
	if (state === 'running' && endAt <= 0) return null;
	if (state === 'paused' && remain <= 0) return null;
	const log = asString(saved['log']);
	const owner = asString(saved['owner']);
	return {
		state,
		endAt,
		remain,
		total,
		log: log || null,
		owner: owner || null,
		rounds: Math.max(0, Math.floor(asNumber(saved['rounds'])))
	};
}
