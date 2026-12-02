// What the custom timers keep on this device, under the keys the earlier aGoldenTimer used (all JSON):
//
//   ff.tactive   [{ id, label, cat, dur, endAt, remain, state, alarm? }]: the timers going (`id` is its log entry;
//                `alarm`: the id of the alarm whose countdown it is, in ff.alarms)
//   ff.tpresets  [{ id, label, cat, dur }]: the saved presets
//   ff.tform     { tH, tM, tS, cat, kind }: the New timer card (h/m/s as the inputs held them, as text)
import { asNumber, asString, isRecord } from '@agoldenhub/types';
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

function parseTimer(value: unknown): ActiveTimer | null {
	if (!isRecord(value)) return null;
	const id = asString(value['id']);
	const state = STATES.find((s) => s === value['state']);
	const alarm = asString(value['alarm']);
	// an alarm's countdown may be days long (to its next day); a custom timer is at most 24 h
	const dur = alarm ? asNumber(value['dur']) : Math.min(MAX_MS, asNumber(value['dur']));
	const endAt = asNumber(value['endAt']);
	if (!id || !state || dur <= 0) return null;
	if (state === 'running' && endAt <= 0) return null;
	const timer: ActiveTimer = {
		id,
		label: asString(value['label']),
		cat: asString(value['cat']) || CUSTOM_CATEGORY,
		dur,
		endAt,
		remain: Math.max(0, asNumber(value['remain'])),
		state
	};
	return alarm ? { ...timer, alarm } : timer;
}

/** the timers in ff.tactive (the alarms' countdowns too), those that make no sense dropped */
export function parseActive(value: unknown): ActiveTimer[] {
	if (!Array.isArray(value)) return [];
	const items: readonly unknown[] = value;
	const seen = new Set<string>();
	const out: ActiveTimer[] = [];
	for (const item of items) {
		const timer = parseTimer(item);
		if (!timer || seen.has(timer.id)) continue;
		seen.add(timer.id);
		out.push(timer);
	}
	return out;
}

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

export function parsePresets(value: unknown): Preset[] {
	if (!Array.isArray(value)) return [];
	const items: readonly unknown[] = value;
	const seen = new Set<string>();
	const out: Preset[] = [];
	for (const item of items) {
		if (!isRecord(item)) continue;
		const id = asString(item['id']);
		const dur = Math.min(MAX_MS, asNumber(item['dur']));
		if (!id || dur <= 0 || seen.has(id)) continue;
		seen.add(id);
		out.push({
			id,
			label: asString(item['label']),
			cat: asString(item['cat']) || CUSTOM_CATEGORY,
			dur
		});
	}
	return out;
}

/** the New timer card as saved: h/m/s as text, `cat` '' when none was saved */
export interface SavedForm {
	readonly tH: string;
	readonly tM: string;
	readonly tS: string;
	readonly cat: string;
	readonly kind: Kind;
}

/** a number field as the input held it: text, or a number written by something else */
const field = (value: unknown, fallback: string): string =>
	typeof value === 'string' ? value : typeof value === 'number' ? String(value) : fallback;

export function parseForm(value: unknown): SavedForm {
	const saved = isRecord(value) ? value : {};
	return {
		tH: field(saved['tH'], DEFAULT_FORM.tH),
		tM: field(saved['tM'], DEFAULT_FORM.tM),
		tS: field(saved['tS'], DEFAULT_FORM.tS),
		cat: asString(saved['cat']),
		kind: KINDS.find((k) => k === saved['kind']) ?? DEFAULT_FORM.kind
	};
}
