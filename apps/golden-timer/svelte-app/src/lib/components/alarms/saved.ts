// What the alarms keep on this device, under the earlier aGoldenTimer's key (JSON):
//
//   ff.alarms   [{ id, time, name, days, on, last }]: `time` "HH:MM" (local), `days` the weekdays it repeats on
//               (0 = Sunday … 6 = Saturday, sorted; [] = rings once), `last` when it last rang or was switched on
//               (epoch ms; the next ring is looked for after it)
import { asBoolean, asNumber, asString, isRecord } from '@agoldenhub/types';
import { NAME_MAX } from './presets.js';

export interface Alarm {
	readonly id: string;
	/** "07:30" */
	readonly time: string;
	/** '' when none was given */
	readonly name: string;
	/** the weekdays it repeats on, sorted; none: it rings once */
	readonly days: readonly number[];
	readonly on: boolean;
	readonly last: number;
}

/** "HH:MM", a time of day */
export function isTime(text: string): boolean {
	const match = /^(\d{2}):(\d{2})$/.exec(text);
	return match !== null && Number(match[1]) < 24 && Number(match[2]) < 60;
}

const isDay = (value: unknown): value is number =>
	typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 6;

/** the weekdays in a stored list, each once, in order */
export function parseDays(value: unknown): number[] {
	if (!Array.isArray(value)) return [];
	const items: readonly unknown[] = value;
	return [...new Set(items.filter(isDay))].sort((a, b) => a - b);
}

function parseAlarm(value: unknown): Alarm | null {
	if (!isRecord(value)) return null;
	const id = asString(value['id']);
	const time = asString(value['time']);
	if (!id || !isTime(time)) return null;
	return {
		id,
		time,
		name: asString(value['name']).slice(0, NAME_MAX),
		days: parseDays(value['days']),
		on: asBoolean(value['on']),
		last: Math.max(0, asNumber(value['last']))
	};
}

/** the alarms in ff.alarms; those without an id or a time, and repeats, dropped */
export function parseAlarms(value: unknown): Alarm[] {
	if (!Array.isArray(value)) return [];
	const items: readonly unknown[] = value;
	const seen = new Set<string>();
	const out: Alarm[] = [];
	for (const item of items) {
		const alarm = parseAlarm(item);
		if (!alarm || seen.has(alarm.id)) continue;
		seen.add(alarm.id);
		out.push(alarm);
	}
	return out;
}
