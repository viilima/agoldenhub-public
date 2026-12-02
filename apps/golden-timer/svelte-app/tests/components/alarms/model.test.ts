import { describe, expect, test } from 'vitest';
import {
	byTime,
	cancelled,
	hostAlarms,
	newAlarm,
	nextRing,
	orderedDays,
	plan,
	rang,
	repeatName,
	ringFrom,
	settled,
	switched,
	toggleDay,
	upcoming
} from '#lib/components/alarms/model.js';
import type { Alarm } from '#lib/components/alarms/saved.js';
import type { ActiveTimer } from '#lib/components/timers/index.js';

// local times, away from any daylight-saving change: Thursday 1 January 2026 is day 4
const at = (day: number, h: number, m = 0, s = 0): number =>
	new Date(2026, 0, day, h, m, s).getTime();
const NOW = at(1, 10, 3, 20);
const alarm = (over: Partial<Alarm> = {}): Alarm => ({
	id: 'a1',
	time: '07:30',
	name: 'Wake',
	days: [],
	on: true,
	last: 0,
	...over
});
const label = (a: Alarm): string => `⏰ ${a.name}`;

describe('nextRing', () => {
	test('no days: today at its time when that is still to come, else tomorrow', () => {
		expect(nextRing(alarm({ time: '10:04' }), NOW)).toBe(at(1, 10, 4));
		expect(nextRing(alarm({ time: '10:03' }), NOW)).toBe(at(2, 10, 3));
		expect(nextRing(alarm({ time: '00:00' }), NOW)).toBe(at(2, 0, 0));
	});

	test('exactly at its time counts as gone: the next one', () => {
		expect(nextRing(alarm({ time: '10:03' }), at(1, 10, 3))).toBe(at(2, 10, 3));
	});

	test('days: the first of them to come, across the weekend and the month', () => {
		// Thursday 10:03 → Friday
		expect(nextRing(alarm({ days: [1, 2, 3, 4, 5] }), NOW)).toBe(at(2, 7, 30));
		// Friday after 07:30 → Monday the 5th
		expect(nextRing(alarm({ days: [1, 2, 3, 4, 5] }), at(2, 8))).toBe(at(5, 7, 30));
		// only Thursdays, already gone today → a week later
		expect(nextRing(alarm({ days: [4] }), NOW)).toBe(at(8, 7, 30));
		// Saturday 31 January → Sunday 1 February
		expect(nextRing(alarm({ days: [0] }), at(31, 12))).toBe(new Date(2026, 1, 1, 7, 30).getTime());
	});

	test('the same weekday later today still counts', () => {
		expect(nextRing(alarm({ time: '18:00', days: [4] }), NOW)).toBe(at(1, 18));
	});

	test('no such day: null', () => {
		expect(nextRing(alarm({ days: [9] }), NOW)).toBeNull();
	});
});

test('ringFrom: now, or a second after it last rang when that is later', () => {
	expect(ringFrom(alarm({ last: NOW - 1000 }), NOW)).toBe(NOW);
	expect(ringFrom(alarm({ last: NOW - 999 }), NOW)).toBe(NOW + 1);
	expect(ringFrom(alarm({ last: at(2, 7, 30) }), NOW)).toBe(at(2, 7, 30, 1));
});

test('upcoming: the next ring after the last; none when off', () => {
	expect(upcoming(alarm({ days: [5], last: at(2, 7, 30) }), NOW)).toBe(at(9, 7, 30));
	expect(upcoming(alarm({ on: false }), NOW)).toBeNull();
});

test('repeatName: once, every day, weekdays, weekends, else none', () => {
	expect(repeatName([])).toBe('once');
	expect(repeatName([0, 1, 2, 3, 4, 5, 6])).toBe('daily');
	expect(repeatName([1, 2, 3, 4, 5])).toBe('weekdays');
	expect(repeatName([0, 6])).toBe('weekends');
	expect(repeatName([1, 3])).toBeNull();
});

test('orderedDays puts Monday first, Sunday last', () => {
	expect(orderedDays([0, 3, 1])).toEqual([1, 3, 0]);
});

test('toggleDay picks or unpicks one day, sorted', () => {
	expect(toggleDay([3, 1].sort(), 0)).toEqual([0, 1, 3]);
	expect(toggleDay([0, 1, 3], 1)).toEqual([0, 3]);
});

test('byTime: earliest time of day first, the list itself untouched', () => {
	const list = [alarm({ id: 'b', time: '21:00' }), alarm({ id: 'a', time: '06:15' })];
	expect(byTime(list).map((a) => a.id)).toEqual(['a', 'b']);
	expect(list[0]?.id).toBe('b');
});

describe('newAlarm', () => {
	const form = { time: '06:45', name: '  Gym  ', days: [5, 1] };

	test('switched on, its name trimmed, its days sorted, ringing after now', () => {
		expect(newAlarm(form, 0, 'x', NOW)).toEqual({
			alarm: { id: 'x', time: '06:45', name: 'Gym', days: [1, 5], on: true, last: NOW }
		});
	});

	test('no time picked, or 30 already: refused with a reason', () => {
		expect(newAlarm({ ...form, time: '' }, 0, 'x', NOW)).toEqual({ error: 'noTime' });
		expect(newAlarm(form, 29, 'x', NOW)).toHaveProperty('alarm');
		expect(newAlarm(form, 30, 'x', NOW)).toEqual({ error: 'tooMany' });
	});
});

describe('what happens to an alarm', () => {
	test('rang: it remembers when; a one-time alarm switches off, a repeating one stays on', () => {
		expect(rang(alarm({ last: 5 }), NOW)).toMatchObject({ on: false, last: NOW });
		expect(rang(alarm({ days: [1] }), NOW)).toMatchObject({ on: true, last: NOW });
		expect(rang(alarm({ last: NOW + 9 }), NOW).last).toBe(NOW + 9);
	});

	test('cancelled: off, and a last ring in the future goes back to now', () => {
		expect(cancelled(alarm({ days: [1], last: NOW + 9 }), NOW)).toMatchObject({
			on: false,
			last: NOW
		});
		expect(cancelled(alarm({ last: 5 }), NOW).last).toBe(5);
	});

	test('switched on: it rings next after now; switched off: only off', () => {
		expect(switched(alarm({ on: false, last: 5 }), true, NOW)).toMatchObject({
			on: true,
			last: NOW
		});
		expect(switched(alarm({ last: 5 }), false, NOW)).toMatchObject({ on: false, last: 5 });
	});

	test('settled: a last ring in the future becomes now; otherwise the same alarm', () => {
		expect(settled(alarm({ last: NOW + 1 }), NOW).last).toBe(NOW);
		const past = alarm({ last: NOW - 1 });
		expect(settled(past, NOW)).toBe(past);
	});
});

const countdown = (over: Partial<ActiveTimer>): ActiveTimer => ({
	id: 'c',
	label: '⏰ Edited',
	cat: 'custom',
	dur: 1000,
	endAt: at(2, 7, 30),
	remain: 1000,
	state: 'running',
	alarm: 'a1',
	...over
});

describe('plan', () => {
	test('a countdown for each switched-on alarm without one; the switched-on ones listed', () => {
		const alarms = [
			alarm(),
			alarm({ id: 'a2', time: '12:00', name: 'Lunch' }),
			alarm({ id: 'a3', on: false })
		];
		const { arms, on } = plan(alarms, [countdown({})], NOW, label);
		expect(arms).toEqual([{ alarm: 'a2', label: '⏰ Lunch', at: at(1, 12) }]);
		expect([...on]).toEqual(['a1', 'a2']);
	});

	test('a ringing countdown keeps its alarm from getting the next until dismissed', () => {
		expect(
			plan([alarm({ days: [1] })], [countdown({ state: 'ringing' })], NOW, label).arms
		).toEqual([]);
	});
});

describe('hostAlarms', () => {
	test('the countdowns still to ring, with their (log) names', () => {
		const list = hostAlarms(
			[],
			[countdown({}), countdown({ id: 'r', state: 'ringing' })],
			NOW,
			label
		);
		expect(list).toEqual([{ at: at(2, 7, 30), label: '⏰ Edited', alarm: true }]);
	});

	test('a repeating alarm’s next four times, each once (its countdown’s time not twice)', () => {
		const list = hostAlarms(
			[alarm({ days: [5] })],
			[countdown({ endAt: at(2, 7, 30) })],
			NOW,
			label
		);
		expect(list.map((x) => x.at)).toEqual([
			at(2, 7, 30),
			at(9, 7, 30),
			at(16, 7, 30),
			at(23, 7, 30)
		]);
		expect(list[1]).toEqual({ at: at(9, 7, 30), label: '⏰ Wake', alarm: true });
	});

	test('a one-time alarm: its time when it has no countdown yet; nothing when off', () => {
		expect(hostAlarms([alarm()], [], NOW, label)).toEqual([
			{ at: at(2, 7, 30), label: '⏰ Wake', alarm: true }
		]);
		expect(hostAlarms([alarm()], [countdown({ state: 'ringing' })], NOW, label)).toEqual([]);
		expect(hostAlarms([alarm({ on: false, days: [1] })], [], NOW, label)).toEqual([]);
	});

	test('timers that are no alarm’s are left to others', () => {
		const tea: ActiveTimer = {
			id: 't',
			label: 'Tea',
			cat: 'custom',
			dur: 1000,
			endAt: at(2, 7, 30),
			remain: 1000,
			state: 'running'
		};
		expect(hostAlarms([], [tea], NOW, label)).toEqual([]);
	});
});
