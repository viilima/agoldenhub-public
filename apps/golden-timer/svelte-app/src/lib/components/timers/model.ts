// The custom timers' logic: pure functions. The time (`now`), the randomness (`random`) and the category names come
// in as arguments.
import { MAX_MS } from '#lib/state/index.js';
import {
	ALARM_LATE_MS,
	CUSTOM_CATEGORY,
	CUSTOM_LABEL,
	FIXED_KINDS,
	type FixedKind,
	type Kind,
	MAX_RUNNING,
	RANDOM_LABEL,
	SHORTEST_MS
} from './presets.js';
import type { ActiveTimer } from './saved.js';
import { rangeSeconds } from '#lib/components/random/index.js';

const MINUTE = 60_000;

/** ms → "4:30" (a kind's length under its name) */
export function shortLength(ms: number): string {
	const total = Math.round(ms / 1000);
	return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export const fixedKind = (kind: Kind): FixedKind | undefined =>
	FIXED_KINDS.find((k) => k.id === kind);

/** the category a kind picks when the user picked none */
export const kindCategory = (kind: Kind): string => fixedKind(kind)?.cat ?? CUSTOM_CATEGORY;

/** a whole, non-negative number from what an input holds ('' and nonsense are 0) */
const whole = (text: string): number => {
	const n = Math.floor(Number(text));
	return Number.isFinite(n) ? Math.max(0, n) : 0;
};

/** the length the h/m/s inputs hold, ms */
export const lengthMs = (form: { tH: string; tM: string; tS: string }): number =>
	(whole(form.tH) * 3600 + whole(form.tM) * 60 + whole(form.tS)) * 1000;

/** ms → the h/m/s inputs */
export function splitLength(ms: number): { tH: string; tM: string; tS: string } {
	const total = Math.round(Math.max(0, ms) / 1000);
	return {
		tH: String(Math.floor(total / 3600)),
		tM: String(Math.floor((total % 3600) / 60)),
		tS: String(total % 60)
	};
}

/** a length in the range, to the second, ms */
export const pickLength = (range: readonly [number, number], random: () => number): number =>
	(range[0] + Math.floor(random() * (range[1] - range[0] + 1))) * 1000;

export type FormError = 'tooShort' | 'tooLong' | 'tooMany' | 'tooManyPresets';

/** what starts a timer (or makes a preset) */
export interface TimerStart {
	readonly label: string;
	readonly cat: string;
	readonly dur: number;
	readonly notes?: string;
}

export interface FormInput {
	readonly kind: Kind;
	readonly tH: string;
	readonly tM: string;
	readonly tS: string;
	/** the chosen category id ('' for none) */
	readonly cat: string;
	/** the typed custom name */
	readonly label: string;
	readonly notes: string;
	readonly range: { minM: number; minS: number; maxM: number; maxS: number };
}

/**
 * The timer the New timer card describes, or what is wrong with it. A category the user chose names the timer after
 * it (except Custom); a typed custom name wins.
 */
export function readForm(
	form: FormInput,
	categoryName: (id: string) => string,
	random: () => number
): { timer: TimerStart } | { error: FormError } {
	const notes = form.notes.trim();
	const fixed = fixedKind(form.kind);
	if (fixed) {
		const cat = form.cat || fixed.cat;
		const named = cat !== fixed.cat && cat !== CUSTOM_CATEGORY;
		return {
			timer: { label: named ? categoryName(cat) : fixed.label, cat, dur: fixed.dur, notes }
		};
	}
	const cat = form.cat || CUSTOM_CATEGORY;
	const byCategory = cat !== CUSTOM_CATEGORY ? categoryName(cat) : null;
	if (form.kind === 'random') {
		const range = rangeSeconds(form.range);
		if (range[1] * 1000 > MAX_MS) return { error: 'tooLong' };
		const dur = pickLength(range, random);
		return { timer: { label: byCategory ?? RANDOM_LABEL, cat, dur, notes } };
	}
	const dur = lengthMs(form);
	if (dur < SHORTEST_MS) return { error: 'tooShort' };
	if (dur > MAX_MS) return { error: 'tooLong' };
	const label = form.label.trim() || byCategory || CUSTOM_LABEL;
	return { timer: { label, cat, dur, notes } };
}

/** another custom timer may start (the alarms' countdowns in `list` are not counted) */
export const canStart = (list: readonly ActiveTimer[]): boolean =>
	list.filter((t) => t.alarm === undefined).length < MAX_RUNNING;

/** an alarm's countdown, to ring at `at` */
export interface AlarmArm {
	/** the alarm's id */
	readonly alarm: string;
	readonly label: string;
	readonly at: number;
}

/** what Alarms hears from its countdowns (connected once, before the timers' `restore`) */
export interface AlarmHooks {
	/** the countdown of alarm `alarm` reached its time `at`: it rings, or was missed */
	rang(alarm: string, at: number): void;
	/** Cancel on its card */
	cancelled(alarm: string, now: number): void;
	/** a countdown went away, or the timers were restored: arm the next ones (through `syncAlarms`) */
	rearm(now: number): void;
}

export function newAlarmTimer(id: string, arm: AlarmArm, now: number): ActiveTimer {
	const dur = Math.max(1, arm.at - now);
	return {
		id,
		label: arm.label,
		cat: CUSTOM_CATEGORY,
		dur,
		endAt: arm.at,
		remain: dur,
		state: 'running',
		alarm: arm.alarm
	};
}

/** an alarm's countdown seen so long after its time (the app was closed) that it is logged as missed, not rung */
export const isMissed = (t: ActiveTimer, now: number): boolean =>
	t.alarm !== undefined && now - t.endAt > ALARM_LATE_MS;

export function newTimer(id: string, start: TimerStart, now: number): ActiveTimer {
	return {
		id,
		label: start.label,
		cat: start.cat,
		dur: start.dur,
		endAt: now + start.dur,
		remain: start.dur,
		state: 'running'
	};
}

/** ms still to go (never more than its length: the clock may be a tick behind a timer just started) */
export function leftMs(t: ActiveTimer, now: number): number {
	if (t.state === 'running') return Math.min(t.dur, Math.max(0, t.endAt - now));
	if (t.state === 'paused') return t.remain;
	return 0;
}

/** how much is left, 0–100 */
export function leftPercent(t: ActiveTimer, now: number): number {
	return t.dur > 0 ? Math.max(0, Math.min(100, (leftMs(t, now) / t.dur) * 100)) : 0;
}

/** an alarm's countdown is never paused (it rings at a set time) */
export function pauseTimer(t: ActiveTimer, now: number): ActiveTimer {
	return t.state === 'running' && t.alarm === undefined
		? { ...t, state: 'paused', remain: Math.max(0, t.endAt - now) }
		: t;
}

export function resumeTimer(t: ActiveTimer, now: number): ActiveTimer {
	return t.state === 'paused' ? { ...t, state: 'running', endAt: now + t.remain } : t;
}

/** "+1 min": as much of `add` as keeps what is left within MAX_MS (0: nothing changed; never an alarm's) */
export function addTime(
	t: ActiveTimer,
	add: number,
	now: number
): { timer: ActiveTimer; added: number } {
	if (t.state === 'ringing' || t.alarm !== undefined) return { timer: t, added: 0 };
	const added = Math.max(0, Math.min(add, MAX_MS - leftMs(t, now)));
	if (!added) return { timer: t, added };
	const longer = { ...t, dur: t.dur + added };
	return {
		timer:
			t.state === 'running'
				? { ...longer, endAt: t.endAt + added }
				: { ...longer, remain: t.remain + added },
		added
	};
}

/** `a` and `b` (epoch ms) fall on the same local day */
export const sameDay = (a: number, b: number): boolean =>
	new Date(a).toDateString() === new Date(b).toDateString();

/** running timers whose time is up at `now` */
export const dueIds = (list: readonly ActiveTimer[], now: number): string[] =>
	list.filter((t) => t.state === 'running' && t.endAt <= now).map((t) => t.id);

/** when the next running timer is up, or null when none runs */
export function nextEnd(list: readonly ActiveTimer[]): number | null {
	const ends = list.filter((t) => t.state === 'running').map((t) => t.endAt);
	return ends.length ? Math.min(...ends) : null;
}

/**
 * When it is done, to the minute, as the earlier app showed it. Never paused: the start (rounded down) plus the set
 * length (a started minute counts whole), so a 15 min break set to 14:30 started at 10:03 shows 10:18. Else (or with
 * no log entry to say when it started): the end, rounded up.
 */
export function shownEnd(
	entry: { start: number; pausedMs: number } | undefined,
	dur: number,
	endAt: number
): number {
	if (!entry || entry.pausedMs) return Math.ceil(endAt / MINUTE) * MINUTE;
	return Math.floor(entry.start / MINUTE) * MINUTE + Math.ceil(dur / MINUTE) * MINUTE;
}

/** a new preset id: the time in base 36 and five random letters (the earlier app's shape) */
export const newId = (now: number, random: () => number): string =>
	now.toString(36) +
	Array.from({ length: 5 }, () => Math.floor(random() * 36).toString(36)).join('');
