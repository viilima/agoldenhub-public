import { describe, expect, test } from 'vitest';
import {
	addTime,
	canStart,
	dueIds,
	type FormInput,
	isMissed,
	kindCategory,
	leftMs,
	leftPercent,
	lengthMs,
	newAlarmTimer,
	newId,
	newTimer,
	nextEnd,
	pauseTimer,
	pickLength,
	readForm,
	resumeTimer,
	sameDay,
	shortLength,
	shownEnd,
	splitLength
} from '#lib/components/timers/model.js';
import type { ActiveTimer } from '#lib/components/timers/saved.js';

const NOW = 1_796_000_000_000;
const DAY = 24 * 3600 * 1000;
const RANGE = { minM: 1, minS: 30, maxM: 4, maxS: 30 };
const names: Record<string, string> = { break: 'Break', lunch: 'Lunch', reading: 'Reading' };
const name = (id: string): string => names[id] ?? id;

const form = (over: Partial<FormInput> = {}): FormInput => ({
	kind: 'b5',
	tH: '0',
	tM: '5',
	tS: '0',
	cat: '',
	label: '',
	notes: '',
	range: RANGE,
	...over
});

const running: ActiveTimer = {
	id: 'a',
	label: 'Tea',
	cat: 'custom',
	dur: 60_000,
	endAt: NOW + 30_000,
	remain: 60_000,
	state: 'running'
};
const paused: ActiveTimer = { ...running, state: 'paused', remain: 20_000 };
const ringing: ActiveTimer = { ...running, state: 'ringing' };

describe('formatting', () => {
	test('shortLength shows a kind’s length without a leading zero', () => {
		expect(shortLength(270_000)).toBe('4:30');
		expect(shortLength(1_770_000)).toBe('29:30');
	});
});

describe('the length inputs', () => {
	test('lengthMs reads h/m/s text, nonsense and negatives as 0, fractions cut', () => {
		expect(lengthMs({ tH: '1', tM: '2', tS: '3' })).toBe(3_723_000);
		expect(lengthMs({ tH: '', tM: 'x', tS: '-4' })).toBe(0);
		expect(lengthMs({ tH: '0', tM: '1.9', tS: '0' })).toBe(60_000);
	});

	test('splitLength fills the inputs back', () => {
		expect(splitLength(DAY)).toEqual({ tH: '24', tM: '0', tS: '0' });
		expect(splitLength(90_000)).toEqual({ tH: '0', tM: '1', tS: '30' });
	});
});

describe('the random range', () => {
	test('pickLength is a whole second from either end of the range', () => {
		expect(pickLength([90, 270], () => 0)).toBe(90_000);
		expect(pickLength([90, 270], () => 0.999_999)).toBe(270_000);
	});
});

test('kindCategory: a set break’s own category, else Custom', () => {
	expect(kindCategory('b5')).toBe('break');
	expect(kindCategory('lunch')).toBe('lunch');
	expect(kindCategory('random')).toBe('custom');
	expect(kindCategory('custom')).toBe('custom');
});

describe('readForm', () => {
	const read = (over: Partial<FormInput>) => readForm(form(over), name, () => 0);

	test('a set break: its name, length and category', () => {
		expect(read({ kind: 'b15', notes: '  hi  ' })).toEqual({
			timer: { label: '15m break', cat: 'break', dur: 870_000, notes: 'hi' }
		});
	});

	test('a set break in another category is named after it, but not after Custom', () => {
		expect(read({ kind: 'lunch', cat: 'reading' })).toMatchObject({
			timer: { label: 'Reading', cat: 'reading' }
		});
		expect(read({ kind: 'lunch', cat: 'custom' })).toMatchObject({
			timer: { label: '30m lunch', cat: 'custom' }
		});
	});

	test('random: a length in the range, named Random timer or after its category', () => {
		expect(read({ kind: 'random' })).toEqual({
			timer: { label: 'Random timer', cat: 'custom', dur: 90_000, notes: '' }
		});
		expect(read({ kind: 'random', cat: 'break' })).toMatchObject({ timer: { label: 'Break' } });
	});

	test('random: a range longer than 24 h is refused', () => {
		expect(read({ kind: 'random', range: { ...RANGE, maxM: 24 * 60 + 1 } })).toEqual({
			error: 'tooLong'
		});
	});

	test('custom: the typed name wins, else the category, else Custom', () => {
		expect(read({ kind: 'custom', label: ' Tea ' })).toMatchObject({
			timer: { label: 'Tea', dur: 300_000 }
		});
		expect(read({ kind: 'custom', cat: 'break' })).toMatchObject({ timer: { label: 'Break' } });
		expect(read({ kind: 'custom' })).toMatchObject({ timer: { label: 'Custom', cat: 'custom' } });
	});

	test('custom: from 1 s to 24 h', () => {
		expect(read({ kind: 'custom', tM: '0', tS: '0' })).toEqual({ error: 'tooShort' });
		expect(read({ kind: 'custom', tM: '0', tS: '1' })).toMatchObject({ timer: { dur: 1000 } });
		expect(read({ kind: 'custom', tH: '24', tM: '0' })).toMatchObject({ timer: { dur: DAY } });
		expect(read({ kind: 'custom', tH: '24', tM: '0', tS: '1' })).toEqual({ error: 'tooLong' });
	});
});

test('canStart: up to 20 at once, the alarms’ countdowns not counted', () => {
	const many = (n: number, over: Partial<ActiveTimer> = {}): ActiveTimer[] =>
		Array.from({ length: n }, (_, i) => ({ ...running, id: `t${i}`, ...over }));
	expect(canStart(many(19))).toBe(true);
	expect(canStart(many(20))).toBe(false);
	expect(canStart([...many(19), ...many(5, { alarm: 'a' })])).toBe(true);
});

describe('alarms’ countdowns', () => {
	const alarm = newAlarmTimer(
		'x',
		{ alarm: 'a1', label: '⏰ Wake · 07:30', at: NOW + DAY * 3 },
		NOW
	);

	test('newAlarmTimer counts down to the alarm’s time, days long if need be', () => {
		expect(alarm).toEqual({
			id: 'x',
			label: '⏰ Wake · 07:30',
			cat: 'custom',
			dur: DAY * 3,
			endAt: NOW + DAY * 3,
			remain: DAY * 3,
			state: 'running',
			alarm: 'a1'
		});
	});

	test('never paused, never +1 min', () => {
		expect(pauseTimer(alarm, NOW)).toBe(alarm);
		expect(addTime(alarm, 60_000, NOW)).toEqual({ timer: alarm, added: 0 });
	});

	test('isMissed: an alarm’s countdown more than 15 min past its time; a timer never', () => {
		const end = alarm.endAt;
		expect(isMissed(alarm, end + 15 * 60_000)).toBe(false);
		expect(isMissed(alarm, end + 15 * 60_000 + 1)).toBe(true);
		expect(isMissed({ ...running, endAt: end }, end + DAY)).toBe(false);
	});
});

test('sameDay: the same local date', () => {
	const at = (d: number, h: number): number => new Date(2026, 0, d, h).getTime();
	expect(sameDay(at(1, 0), at(1, 23))).toBe(true);
	expect(sameDay(at(1, 23), at(2, 0))).toBe(false);
});

test('newTimer runs from now for its length', () => {
	expect(newTimer('x', { label: 'Tea', cat: 'custom', dur: 5000 }, NOW)).toEqual({
		id: 'x',
		label: 'Tea',
		cat: 'custom',
		dur: 5000,
		endAt: NOW + 5000,
		remain: 5000,
		state: 'running'
	});
});

describe('what is left', () => {
	test('running: until its end, never under 0 or over its length', () => {
		expect(leftMs(running, NOW)).toBe(30_000);
		expect(leftMs(running, NOW + 99_000)).toBe(0);
		expect(leftMs(running, NOW - 99_000)).toBe(60_000);
	});

	test('paused: what was left; ringing: nothing', () => {
		expect(leftMs(paused, NOW + 99_000)).toBe(20_000);
		expect(leftMs(ringing, NOW)).toBe(0);
	});

	test('leftPercent of its length', () => {
		expect(leftPercent(running, NOW)).toBe(50);
		expect(leftPercent(ringing, NOW)).toBe(0);
		expect(leftPercent({ ...running, dur: 0 }, NOW)).toBe(0);
	});
});

describe('pause and resume', () => {
	test('pause keeps what is left; pausing again changes nothing', () => {
		expect(pauseTimer(running, NOW + 10_000)).toMatchObject({ state: 'paused', remain: 20_000 });
		expect(pauseTimer(paused, NOW)).toBe(paused);
	});

	test('resume ends what was left from now; resuming a running one changes nothing', () => {
		expect(resumeTimer(paused, NOW)).toMatchObject({ state: 'running', endAt: NOW + 20_000 });
		expect(resumeTimer(running, NOW)).toBe(running);
	});
});

describe('+1 min', () => {
	test('running: a later end and a longer length', () => {
		expect(addTime(running, 60_000, NOW)).toEqual({
			timer: { ...running, endAt: running.endAt + 60_000, dur: 120_000 },
			added: 60_000
		});
	});

	test('paused: more left', () => {
		expect(addTime(paused, 60_000, NOW).timer).toMatchObject({ remain: 80_000, dur: 120_000 });
	});

	test('never more than 24 h left; nothing once it rings', () => {
		const long = { ...running, dur: DAY, endAt: NOW + DAY - 20_000 };
		expect(addTime(long, 60_000, NOW).added).toBe(20_000);
		expect(addTime({ ...long, endAt: NOW + DAY }, 60_000, NOW)).toMatchObject({ added: 0 });
		expect(addTime(ringing, 60_000, NOW)).toEqual({ timer: ringing, added: 0 });
	});
});

test('dueIds: running timers whose end has come', () => {
	const late = { ...running, id: 'b', endAt: NOW - 1 };
	expect(dueIds([running, late, { ...paused, endAt: 0 }], NOW)).toEqual(['b']);
	expect(dueIds([running], NOW + 30_000)).toEqual(['a']);
});

test('nextEnd: the soonest running end, or null', () => {
	expect(nextEnd([running, { ...running, endAt: NOW + 5 }, { ...paused, endAt: 1 }])).toBe(NOW + 5);
	expect(nextEnd([paused, ringing])).toBeNull();
});

describe('shownEnd', () => {
	const at = (h: number, m: number, s = 0): number => new Date(2026, 0, 1, h, m, s).getTime();

	test('never paused: the start’s minute plus the length in whole minutes (10:03 + 14:30 → 10:18)', () => {
		expect(shownEnd({ start: at(10, 3, 40), pausedMs: 0 }, 870_000, at(10, 18, 10))).toBe(
			at(10, 18)
		);
	});

	test('paused at some time, or no entry: the end rounded up to the minute', () => {
		expect(shownEnd({ start: at(10, 0), pausedMs: 5000 }, 60_000, at(10, 1, 5))).toBe(at(10, 2));
		expect(shownEnd(undefined, 60_000, at(10, 1))).toBe(at(10, 1));
	});
});

test('newId: the time in base 36 and five letters', () => {
	expect(newId(NOW, () => 0)).toBe(`${NOW.toString(36)}00000`);
	expect(newId(NOW, () => 0.999)).toMatch(/z{5}$/);
});
