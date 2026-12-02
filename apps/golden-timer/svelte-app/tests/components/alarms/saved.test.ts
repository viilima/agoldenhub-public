import { describe, expect, test } from 'vitest';
import { isTime, parseAlarms, parseDays } from '#lib/components/alarms/saved.js';

/** ff.alarms as the earlier app wrote it: a weekday alarm, a one-time one switched off */
const ALARMS = [
	{
		id: 'mi3k2abcde',
		time: '07:30',
		name: 'Wake up',
		days: [1, 2, 3, 4, 5],
		on: true,
		last: 1_767_000_000_000
	},
	{ id: 'mi3k2fghij', time: '13:05', name: '', days: [], on: false, last: 1_767_100_000_000 }
];

describe('ff.alarms', () => {
	test('today’s shape is read as it is', () => {
		expect(parseAlarms(ALARMS)).toEqual(ALARMS);
	});

	test('nothing saved, not a list, or not JSON (read as null): no alarms', () => {
		expect(parseAlarms(null)).toEqual([]);
		expect(parseAlarms({ id: 'a' })).toEqual([]);
		expect(parseAlarms('[')).toEqual([]);
	});

	test('alarms without an id or a time of day, and repeats, are dropped', () => {
		const ok = ALARMS[0];
		expect(
			parseAlarms([
				{ ...ok, id: '' },
				{ ...ok, time: '7:30' },
				{ ...ok, time: '24:00' },
				{ ...ok, time: '07:60' },
				{ ...ok, time: 730 },
				null,
				ok,
				{ ...ok, name: 'again' }
			])
		).toEqual([ok]);
	});

	test('wrong types become defaults: no name, rings once, off, never rang; a long name is cut', () => {
		expect(
			parseAlarms([{ id: 'a', time: '06:00', name: 'x'.repeat(80), days: 'mon', on: 1, last: -5 }])
		).toEqual([{ id: 'a', time: '06:00', name: 'x'.repeat(60), days: [], on: false, last: 0 }]);
	});
});

test('parseDays: whole days 0–6, each once, sorted', () => {
	expect(parseDays([5, 1, 1, 0, 7, -1, 2.5, '3', null])).toEqual([0, 1, 5]);
	expect(parseDays(undefined)).toEqual([]);
});

test('isTime: "HH:MM" of a real time of day', () => {
	expect(isTime('00:00')).toBe(true);
	expect(isTime('23:59')).toBe(true);
	expect(isTime('')).toBe(false);
	expect(isTime('7:30')).toBe(false);
	expect(isTime('12:3')).toBe(false);
	expect(isTime('07:30:00')).toBe(false);
});
