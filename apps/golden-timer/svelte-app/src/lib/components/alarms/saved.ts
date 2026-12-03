// What the alarms keep on this device, under the earlier aGoldenTimer's key (JSON):
//
//   ff.alarms   [{ id, time, name, days, on, last }]: `time` "HH:MM" (local), `days` the weekdays it repeats on
//               (0 = Sunday … 6 = Saturday, sorted; [] = rings once), `last` when it last rang or was switched on
//               (epoch ms; the next ring is looked for after it)
import {
	type Saved,
	savedBoolean,
	savedListById,
	savedNumber,
	savedRecord,
	savedText
} from '@agoldenhub/page';
import * as v from 'valibot';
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

const DaysSchema: Saved<number[]> = v.fallback(
	v.pipe(
		v.array(v.unknown()),
		v.transform((items) => [...new Set(items.filter(isDay))].sort((a, b) => a - b))
	),
	() => []
);

/** the weekdays in a stored list, each once, in order */
export const parseDays = (value: unknown): number[] => v.parse(DaysSchema, value);

const AlarmSchema: Saved<Alarm> = v.pipe(
	savedRecord,
	v.object({
		id: v.pipe(v.string(), v.nonEmpty()),
		time: v.pipe(v.string(), v.check(isTime)),
		name: v.fallback(
			v.pipe(
				savedText(),
				v.transform((name) => name.slice(0, NAME_MAX))
			),
			''
		),
		days: DaysSchema,
		on: savedBoolean(),
		last: v.fallback(
			v.pipe(
				savedNumber(),
				v.transform((last) => Math.max(0, last))
			),
			0
		)
	})
);

/** the alarms in ff.alarms; those without an id or a time, and repeats, dropped */
export const parseAlarms = (value: unknown): Alarm[] => v.parse(savedListById(AlarmSchema), value);
