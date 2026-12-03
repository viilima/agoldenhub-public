// What the custom timers keep on this device, under the keys the earlier aGoldenTimer used (all JSON):
//
//   ff.tactive   [{ id, label, cat, dur, endAt, remain, state, alarm? }]: the timers going (`id` is its log entry;
//                `alarm`: the id of the alarm whose countdown it is, in ff.alarms)
//   ff.tpresets  [{ id, label, cat, dur }]: the saved presets
//   ff.tform     { tH, tM, tS, cat, kind }: the New timer card (h/m/s as the inputs held them, as text)
import {
	type Saved,
	savedFrom,
	savedListById,
	savedNumber,
	savedObject,
	savedPick,
	savedRecord,
	savedText
} from '@agoldenhub/page';
import * as v from 'valibot';
import { MAX_MS } from '#lib/state/index.js';
import { CUSTOM_CATEGORY, DEFAULT_FORM, type Kind, KINDS } from './presets.js';

export type TimerState = 'running' | 'paused' | 'ringing';
const STATES: readonly TimerState[] = ['running', 'paused', 'ringing'];

/** one custom timer going */
export interface ActiveTimer {
	/** its entry in the timer log */
	readonly id: string;
	readonly label: string;
	readonly cat: string;
	/** its set length, ms ("+1 min" makes it longer) */
	readonly dur: number;
	/** when it rings (running) */
	readonly endAt: number;
	/** ms left (paused) */
	readonly remain: number;
	readonly state: TimerState;
	/** an alarm's countdown to its set time: the alarm's id (no pause, no "+1 min"; Cancel switches the alarm off) */
	readonly alarm?: string;
}

const ActiveTimerSchema: Saved<ActiveTimer> = v.pipe(
	savedRecord,
	v.object({
		id: v.pipe(v.string(), v.nonEmpty()),
		label: savedText(),
		cat: savedText(),
		dur: savedNumber(),
		endAt: savedNumber(),
		remain: savedNumber(),
		state: v.picklist(STATES),
		alarm: savedText()
	}),
	v.transform(({ alarm, ...timer }) => ({
		...timer,
		cat: timer.cat || CUSTOM_CATEGORY,
		// an alarm's countdown may be days long (to its next day); a custom timer is at most 24 h
		dur: alarm ? timer.dur : Math.min(MAX_MS, timer.dur),
		remain: Math.max(0, timer.remain),
		...(alarm ? { alarm } : {})
	})),
	v.check((timer) => timer.dur > 0 && (timer.state !== 'running' || timer.endAt > 0))
);

/** the timers in ff.tactive (the alarms' countdowns too), those that make no sense dropped */
export const parseActive = (value: unknown): ActiveTimer[] =>
	v.parse(savedListById(ActiveTimerSchema), value);

/** what ff.tactive becomes: each timer in the earlier app's shape (`alarm` only on an alarm's countdown) */
export function activeToSave(timers: readonly ActiveTimer[]): ActiveTimer[] {
	return timers.map(({ id, label, cat, dur, endAt, remain, state, alarm }) =>
		alarm === undefined
			? { id, label, cat, dur, endAt, remain, state }
			: { id, label, cat, dur, endAt, remain, state, alarm }
	);
}

/** one saved preset: tapping it starts a timer */
export interface Preset {
	readonly id: string;
	readonly label: string;
	readonly cat: string;
	/** ms */
	readonly dur: number;
}

const PresetSchema: Saved<Preset> = v.pipe(
	savedRecord,
	v.object({
		id: v.pipe(v.string(), v.nonEmpty()),
		label: savedText(),
		cat: savedText(),
		dur: savedNumber()
	}),
	v.transform((preset) => ({
		...preset,
		cat: preset.cat || CUSTOM_CATEGORY,
		dur: Math.min(MAX_MS, preset.dur)
	})),
	v.check((preset) => preset.dur > 0)
);

export const parsePresets = (value: unknown): Preset[] =>
	v.parse(savedListById(PresetSchema), value);

/** the New timer card as saved: h/m/s as text, `cat` '' when none was saved */
export interface SavedForm {
	readonly tH: string;
	readonly tM: string;
	readonly tS: string;
	readonly cat: string;
	readonly kind: Kind;
}

/** a number field as the input held it: text, or a number written by something else */
const field = (fallback: string): Saved<string> =>
	savedFrom(
		(value) =>
			typeof value === 'string' ? value : typeof value === 'number' ? String(value) : fallback,
		fallback
	);

const FormSchema: Saved<SavedForm> = savedObject({
	tH: field(DEFAULT_FORM.tH),
	tM: field(DEFAULT_FORM.tM),
	tS: field(DEFAULT_FORM.tS),
	cat: savedText(),
	kind: savedPick(KINDS, DEFAULT_FORM.kind)
});

export const parseForm = (value: unknown): SavedForm => v.parse(FormSchema, value);
