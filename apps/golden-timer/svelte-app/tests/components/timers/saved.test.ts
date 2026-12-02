import { describe, expect, test } from 'vitest';
import {
	activeToSave,
	parseActive,
	parseForm,
	parsePresets
} from '#lib/components/timers/saved.js';

const NOW = 1_796_000_000_000;
const DAY = 24 * 3600 * 1000;

/** ff.tactive as the earlier app wrote it: a custom timer, a paused one, a ringing one and an alarm's countdown */
const ACTIVE = [
	{
		id: 'a',
		label: '5m break',
		cat: 'break',
		dur: 270_000,
		endAt: NOW + 1000,
		remain: 270_000,
		state: 'running'
	},
	{ id: 'b', label: 'Tea', cat: 'custom', dur: 60_000, endAt: NOW, remain: 5000, state: 'paused' },
	{ id: 'c', label: 'Lunch', cat: 'lunch', dur: 1000, endAt: NOW, remain: 1000, state: 'ringing' },
	{
		id: 'd',
		label: 'Standup',
		cat: 'custom',
		dur: 1000,
		endAt: NOW,
		remain: 0,
		state: 'running',
		alarm: 'al1'
	}
];

describe('ff.tactive', () => {
	test('today’s shape: the custom timers and the alarms’ countdowns', () => {
		expect(parseActive(ACTIVE)).toEqual(ACTIVE);
	});

	test('nothing saved, not a list, or not JSON (read as null): no timers', () => {
		expect(parseActive(null)).toEqual([]);
		expect(parseActive({ a: 1 })).toEqual([]);
		expect(parseActive('[')).toEqual([]);
	});

	test('entries without an id, a state, a length or (running) an end are dropped, as are repeats', () => {
		const ok = ACTIVE[0];
		expect(
			parseActive([
				{ ...ok, id: '' },
				{ ...ok, state: 'done' },
				{ ...ok, dur: 0 },
				{ ...ok, dur: '5' },
				{ ...ok, endAt: null },
				'x',
				ok,
				{ ...ok, label: 'again' }
			])
		).toEqual([ok]);
	});

	test('wrong types become defaults: no name, Custom, nothing left; a length over 24 h is 24 h', () => {
		expect(
			parseActive([{ id: 'p', state: 'paused', dur: DAY * 2, label: 5, cat: null, remain: -3 }])
		).toEqual([
			{ id: 'p', label: '', cat: 'custom', dur: DAY, endAt: 0, remain: 0, state: 'paused' }
		]);
	});

	test('an alarm’s countdown may be longer than 24 h (to its next day); an `alarm` not text is no alarm', () => {
		const long = { ...ACTIVE[3], dur: DAY * 3, endAt: NOW + DAY * 3 };
		expect(parseActive([long])).toEqual([long]);
		const [notAlarm] = parseActive([{ ...long, alarm: 5 }]);
		expect(notAlarm?.dur).toBe(DAY);
		expect(notAlarm).not.toHaveProperty('alarm');
	});

	test('saving writes every timer in the old shape, `alarm` only on an alarm’s countdown', () => {
		expect(activeToSave(parseActive([...ACTIVE, { ...ACTIVE[0], id: 'e', extra: 1 }]))).toEqual([
			...ACTIVE,
			{ ...ACTIVE[0], id: 'e' }
		]);
		expect(activeToSave([])).toEqual([]);
	});
});

describe('ff.tpresets', () => {
	test('today’s shape is read as it is', () => {
		const saved = [
			{ id: 'p1', label: 'Tea', cat: 'custom', dur: 180_000 },
			{ id: 'p2', label: '5m break', cat: 'break', dur: 270_000 }
		];
		expect(parsePresets(saved)).toEqual(saved);
	});

	test('nothing saved or not a list: no presets', () => {
		expect(parsePresets(null)).toEqual([]);
		expect(parsePresets('x')).toEqual([]);
	});

	test('presets without an id or a length, and repeats, are dropped; wrong types become defaults', () => {
		expect(
			parsePresets([
				{ id: '', dur: 5 },
				{ id: 'a', dur: 0 },
				{ id: 'b', dur: 5000, label: 1, cat: 2 },
				{ id: 'b', dur: 9000 },
				{ id: 'c', dur: DAY * 3, label: 'Long', cat: 'reading' },
				null
			])
		).toEqual([
			{ id: 'b', label: '', cat: 'custom', dur: 5000 },
			{ id: 'c', label: 'Long', cat: 'reading', dur: DAY }
		]);
	});
});

describe('ff.tform', () => {
	test('today’s shape: the inputs as text, the category and the kind', () => {
		const saved = { tH: '1', tM: '20', tS: '', cat: 'reading', kind: 'custom' };
		expect(parseForm(saved)).toEqual(saved);
	});

	test('nothing saved: 5 minutes, no category, the 5m break', () => {
		expect(parseForm(null)).toEqual({ tH: '0', tM: '5', tS: '0', cat: '', kind: 'b5' });
	});

	test('numbers are read as text; other wrong types and unknown kinds become defaults', () => {
		expect(parseForm({ tH: 2, tM: null, tS: true, cat: 4, kind: 'b45' })).toEqual({
			tH: '2',
			tM: '5',
			tS: '0',
			cat: '',
			kind: 'b5'
		});
	});
});
