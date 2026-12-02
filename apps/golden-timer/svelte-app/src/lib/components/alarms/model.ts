// The alarms' logic: pure functions. The time (`now`), new ids and the words of a label come in as arguments.
import type { ActiveTimer, AlarmArm } from '#lib/components/timers/index.js';
import {
	AFTER_LAST_MS,
	DAY_ORDER,
	HOST_RINGS,
	LOOK_DAYS,
	MAX_ALARMS,
	NAME_MAX,
	WEEKDAYS,
	WEEKENDS
} from './presets.js';
import { type Alarm, isTime } from './saved.js';

/** "07:30" → [7, 30] */
function timeParts(time: string): [number, number] {
	const [h = 0, m = 0] = time.split(':').map(Number);
	return [Number.isFinite(h) ? h : 0, Number.isFinite(m) ? m : 0];
}

/**
 * The first time after `from` (epoch ms) the alarm rings, in local time: its time of day on one of its days (any day
 * when it has none). Null when none comes within LOOK_DAYS (no such day).
 */
export function nextRing(
	alarm: { readonly time: string; readonly days: readonly number[] },
	from: number
): number | null {
	const [h, m] = timeParts(alarm.time);
	const day = new Date(from);
	day.setHours(h, m, 0, 0);
	for (let i = 0; i < LOOK_DAYS; i++) {
		if (day.getTime() > from && (!alarm.days.length || alarm.days.includes(day.getDay())))
			return day.getTime();
		day.setDate(day.getDate() + 1);
		day.setHours(h, m, 0, 0);
	}
	return null;
}

/** the next ring is looked for from now, or just after it last rang (or was switched on), whichever is later */
export const ringFrom = (alarm: Alarm, now: number): number =>
	Math.max(now, alarm.last + AFTER_LAST_MS);

/** when a switched-on alarm rings next; null when it is off */
export const upcoming = (alarm: Alarm, now: number): number | null =>
	alarm.on ? nextRing(alarm, ringFrom(alarm, now)) : null;

/** a repeat with a name of its own, or null: the days are listed */
export type RepeatName = 'once' | 'daily' | 'weekdays' | 'weekends';

const sameDays = (a: readonly number[], b: readonly number[]): boolean =>
	a.length === b.length && a.every((d) => b.includes(d));

export function repeatName(days: readonly number[]): RepeatName | null {
	if (!days.length) return 'once';
	if (days.length === 7) return 'daily';
	if (sameDays(days, WEEKDAYS)) return 'weekdays';
	if (sameDays(days, WEEKENDS)) return 'weekends';
	return null;
}

/** the days, Monday first */
export const orderedDays = (days: readonly number[]): number[] =>
	DAY_ORDER.filter((d) => days.includes(d));

/** the day buttons: `day` picked or unpicked, the rest sorted */
export const toggleDay = (days: readonly number[], day: number): number[] =>
	days.includes(day) ? days.filter((d) => d !== day) : [...days, day].sort((a, b) => a - b);

/** earliest time of day first */
export const byTime = (alarms: readonly Alarm[]): Alarm[] =>
	[...alarms].sort((a, b) => a.time.localeCompare(b.time));

export type AddError = 'noTime' | 'tooMany';

export interface AlarmForm {
	readonly time: string;
	readonly name: string;
	readonly days: readonly number[];
}

/** the alarm the form describes, switched on (its first ring comes after `now`), or what is wrong */
export function newAlarm(
	form: AlarmForm,
	count: number,
	id: string,
	now: number
): { alarm: Alarm } | { error: AddError } {
	if (!isTime(form.time)) return { error: 'noTime' };
	if (count >= MAX_ALARMS) return { error: 'tooMany' };
	return {
		alarm: {
			id,
			time: form.time,
			name: form.name.trim().slice(0, NAME_MAX),
			days: [...form.days].sort((a, b) => a - b),
			on: true,
			last: now
		}
	};
}

/** its countdown reached its time `at`: a one-time alarm switches off */
export const rang = (alarm: Alarm, at: number): Alarm => ({
	...alarm,
	last: Math.max(alarm.last, at),
	on: alarm.days.length ? alarm.on : false
});

/** Cancel on its countdown: it switches off */
export const cancelled = (alarm: Alarm, now: number): Alarm => ({
	...alarm,
	on: false,
	last: Math.min(alarm.last, now)
});

/** the switch: switched on, it rings next after `now` */
export const switched = (alarm: Alarm, on: boolean, now: number): Alarm =>
	on ? { ...alarm, on, last: now } : { ...alarm, on };

/** a "last rang" in the future (a clock set back) would skip days: it becomes now */
export const settled = (alarm: Alarm, now: number): Alarm =>
	alarm.last > now ? { ...alarm, last: now } : alarm;

/**
 * What the alarms' countdowns should be: the switched-on alarms (`on`), and a countdown (`arms`) for each of them
 * that has none in `timers`, to its next ring.
 */
export function plan(
	alarms: readonly Alarm[],
	timers: readonly ActiveTimer[],
	now: number,
	label: (alarm: Alarm) => string
): { arms: AlarmArm[]; on: Set<string> } {
	const arms: AlarmArm[] = [];
	const on = new Set<string>();
	for (const alarm of alarms) {
		if (!alarm.on) continue;
		on.add(alarm.id);
		if (timers.some((t) => t.alarm === alarm.id)) continue;
		const at = nextRing(alarm, ringFrom(alarm, now));
		if (at !== null) arms.push({ alarm: alarm.id, label: label(alarm), at });
	}
	return { arms, on };
}

/** one time the host rings an alarm at while the app is closed */
export interface HostAlarm {
	readonly at: number;
	readonly label: string;
	readonly alarm: true;
}

/**
 * Every alarm time the host should know: each countdown still to ring, a one-time alarm's time (when it has no
 * countdown yet), and each switched-on repeating alarm's next HOST_RINGS times, each time once.
 */
export function hostAlarms(
	alarms: readonly Alarm[],
	timers: readonly ActiveTimer[],
	now: number,
	label: (alarm: Alarm) => string
): HostAlarm[] {
	const list: HostAlarm[] = timers
		.filter((t) => t.alarm !== undefined && t.state === 'running' && t.endAt > now)
		.map((t) => ({ at: Math.round(t.endAt), label: t.label, alarm: true }));
	const add = (at: number, alarm: Alarm): void => {
		if (!list.some((x) => x.at === at)) list.push({ at, label: label(alarm), alarm: true });
	};
	for (const alarm of alarms) {
		if (!alarm.on) continue;
		if (!alarm.days.length) {
			const at = timers.some((t) => t.alarm === alarm.id) ? null : upcoming(alarm, now);
			if (at !== null) add(at, alarm);
			continue;
		}
		let from = ringFrom(alarm, now);
		for (let i = 0; i < HOST_RINGS; i++) {
			const at = nextRing(alarm, from);
			if (at === null) break;
			add(at, alarm);
			from = at;
		}
	}
	return list;
}
