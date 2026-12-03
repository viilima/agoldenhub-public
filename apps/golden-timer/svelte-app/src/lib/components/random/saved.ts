// What the random timer keeps on this device, under the keys the earlier aGoldenTimer used (all JSON):
//
//   ff.timer3     { minM, minS, maxM, maxS, repeat, hide }: the range (written as text, as the inputs gave it) and
//                 auto-repeat (`hide` is a copy; ff.hide is what counts)
//   ff.hide       boolean: keep the time secret
//   ff.auto       boolean: start the timer when you win your call
//   ff.autoOffV2  true once ff.auto was turned off for everyone (winning a call used to start the timer by default)
//   ff.rnd        { state, endAt, remain, total, log, owner, rounds } while it runs or is paused, else null
import {
	type Saved,
	savedNumber,
	savedNumberText,
	savedObject,
	savedRecord,
	savedText,
	savedTrue
} from '@agoldenhub/page';
import * as v from 'valibot';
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

const RangeSchema: Saved<RangeSettings> = v.pipe(
	savedObject({
		minM: savedNumberText(DEFAULT_RANGE.minM),
		minS: savedNumberText(DEFAULT_RANGE.minS),
		maxM: savedNumberText(DEFAULT_RANGE.maxM),
		maxS: savedNumberText(DEFAULT_RANGE.maxS),
		repeat: savedTrue
	}),
	v.transform(({ minM, minS, maxM, maxS, repeat }) => {
		const shortest = normalize(minM, minS);
		const longest = normalize(maxM, maxS);
		return {
			minM: shortest.minutes,
			minS: shortest.seconds,
			maxM: longest.minutes,
			maxS: longest.seconds,
			repeat
		};
	})
);

/** each part the stored one or its default; minutes and seconds tidied (90 s → 1 min 30 s) */
export const parseRange = (saved: unknown): RangeSettings => v.parse(RangeSchema, saved);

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

const RunSchema: Saved<SavedRun> = v.pipe(
	savedRecord,
	v.object({
		state: v.picklist(['running', 'paused']),
		endAt: savedNumber(),
		remain: savedNumber(),
		total: savedNumber(),
		log: savedText(),
		owner: savedText(),
		rounds: savedNumber()
	}),
	v.check(
		({ state, endAt, remain, total }) => total > 0 && (state === 'running' ? endAt > 0 : remain > 0)
	),
	v.transform((run) => ({
		...run,
		log: run.log || null,
		owner: run.owner || null,
		rounds: Math.max(0, Math.floor(run.rounds))
	}))
);

/** a running or paused timer, or null (nothing running, or something that makes no sense) */
export function parseRun(saved: unknown): SavedRun | null {
	const run = v.safeParse(RunSchema, saved);
	return run.success ? run.output : null;
}
