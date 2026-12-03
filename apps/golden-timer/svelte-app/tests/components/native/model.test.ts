import { describe, expect, test } from 'vitest';
import {
	dueBy,
	type Going,
	nativeAlarms,
	NO_HOST,
	offers,
	parseInfo,
	raiseStep,
	timerState
} from '#lib/components/native/model.js';

const NOW = 1_000_000;

const idle: Going = {
	random: { phase: 'idle', endAt: 0, remain: 0, label: 'Random timer' },
	timers: [],
	hide: false
};

const going = (
	change: Partial<Omit<Going, 'random'>> & { random?: Partial<Going['random']> }
): Going => ({
	...idle,
	...change,
	random: { ...idle.random, ...change.random }
});

describe('parseInfo', () => {
	test('reads the platform, the version and what the host can do', () => {
		expect(
			parseInfo({ platform: 'android', version: '1.4.0', can: ['bubble', 'watchdog'] })
		).toEqual({
			platform: 'android',
			version: '1.4.0',
			can: ['bubble', 'watchdog']
		});
	});

	test('drops an unknown platform and whatever in can is no name', () => {
		expect(parseInfo({ platform: 'mac', version: 3, can: ['raise', 4, null] })).toEqual({
			platform: '',
			version: '',
			can: ['raise']
		});
	});

	test('an answer that is no object is no host', () => {
		expect(parseInfo(null)).toEqual(NO_HOST);
		expect(parseInfo('android')).toEqual(NO_HOST);
	});
});

describe('offers', () => {
	const android = { platform: 'android', version: '', can: ['nativeAlarms', 'bubble'] } as const;

	test('an optional call needs its name in can', () => {
		expect(offers(android, 'alarms')).toBe(true);
		expect(offers(android, 'alarmSound')).toBe(true);
		expect(offers(android, 'bubble')).toBe(true);
		expect(offers(android, 'watchdog')).toBe(false);
		expect(offers(android, 'raise')).toBe(false);
	});

	test('the calls every Android app answers need the platform', () => {
		for (const call of ['timerState', 'flash', 'takeDismiss'] as const) {
			expect(offers(android, call)).toBe(true);
			expect(offers({ platform: 'win32', version: '', can: ['raise'] }, call)).toBe(false);
		}
	});

	test('no host offers nothing', () => {
		expect(offers(NO_HOST, 'timerState')).toBe(false);
		expect(offers(NO_HOST, 'alarms')).toBe(false);
	});
});

describe('nativeAlarms', () => {
	test('nothing going: only the alarms', () => {
		const alarm = { at: NOW + 5000, label: '07:00', alarm: true };
		expect(nativeAlarms(idle, [alarm], NOW)).toEqual([alarm]);
	});

	test('the running random timer and each running custom timer, kept secret when the time is', () => {
		const list = nativeAlarms(
			going({
				random: { phase: 'running', endAt: NOW + 60_000.4, label: 'Lucky' },
				timers: [
					{ id: 'a', label: 'Tea', state: 'running', endAt: NOW + 30_000, remain: 0 },
					{ id: 'b', label: 'Paused', state: 'paused', endAt: 0, remain: 5000 },
					{ id: 'c', label: 'Rang', state: 'ringing', endAt: NOW - 1, remain: 0 }
				],
				hide: true
			}),
			[],
			NOW
		);
		expect(list).toEqual([
			{ at: NOW + 60_000, label: 'Lucky', secret: true },
			{ at: NOW + 30_000, label: 'Tea', secret: true }
		]);
	});

	test('a running timer whose time is up is no longer sent', () => {
		const list = nativeAlarms(
			going({
				random: { phase: 'running', endAt: NOW },
				timers: [{ id: 'a', label: 'Tea', state: 'running', endAt: NOW, remain: 0 }]
			}),
			[],
			NOW
		);
		expect(list).toEqual([]);
	});
});

describe('timerState', () => {
	test('idle when nothing goes', () => {
		expect(timerState(idle)).toEqual({ state: 'idle', end: 0, remain: 0, hidden: false, id: '' });
	});

	test('the ringing random timer comes first', () => {
		const state = timerState(
			going({
				random: { phase: 'ringing' },
				timers: [{ id: 'a', label: 'Tea', state: 'ringing', endAt: 0, remain: 0 }]
			})
		);
		expect(state).toMatchObject({ state: 'ringing', id: 'random' });
	});

	test('a ringing custom timer before any running one', () => {
		const state = timerState(
			going({
				random: { phase: 'running', endAt: NOW },
				timers: [{ id: 'a', label: 'Tea', state: 'ringing', endAt: 0, remain: 0 }]
			})
		);
		expect(state).toMatchObject({ state: 'ringing', id: 'a' });
	});

	test('the soonest running one; only the random timer keeps its time secret', () => {
		const timers = [
			{ id: 'a', label: 'Tea', state: 'running', endAt: NOW + 9000, remain: 0 },
			{ id: 'b', label: 'Egg', state: 'running', endAt: NOW + 3000.6, remain: 0 }
		] as const;
		expect(
			timerState(going({ random: { phase: 'running', endAt: NOW + 5000 }, timers, hide: true }))
		).toEqual({ state: 'running', end: NOW + 3001, remain: 0, hidden: false, id: 'b' });
		expect(
			timerState(going({ random: { phase: 'running', endAt: NOW + 1000 }, timers, hide: true }))
		).toEqual({ state: 'running', end: NOW + 1000, remain: 0, hidden: true, id: 'random' });
	});

	test('a paused random timer before a paused custom one', () => {
		const timers = [{ id: 'a', label: 'Tea', state: 'paused', endAt: 0, remain: 7000 }] as const;
		expect(
			timerState(going({ random: { phase: 'paused', remain: 4000 }, timers, hide: true }))
		).toEqual({
			state: 'paused',
			end: 0,
			remain: 4000,
			hidden: true,
			id: 'random'
		});
		expect(timerState(going({ timers }))).toEqual({
			state: 'paused',
			end: 0,
			remain: 7000,
			hidden: false,
			id: 'a'
		});
	});
});

describe('raiseStep', () => {
	test('raises when something starts ringing and the user wants it', () => {
		expect(raiseStep(false, true, true)).toBe(true);
	});

	test('does not raise when the user does not want it, nor twice', () => {
		expect(raiseStep(false, true, false)).toBeNull();
		expect(raiseStep(true, true, true)).toBeNull();
	});

	test('puts the window back when nothing rings any more, even with the setting since turned off', () => {
		expect(raiseStep(true, false, false)).toBe(false);
		expect(raiseStep(false, false, true)).toBeNull();
	});
});

describe('dueBy', () => {
	test('what is ringing, and what runs with its time up by then', () => {
		const due = dueBy(
			going({
				random: { phase: 'running', endAt: NOW },
				timers: [
					{ id: 'a', label: '', state: 'running', endAt: NOW, remain: 0 },
					{ id: 'b', label: '', state: 'running', endAt: NOW + 1, remain: 0 },
					{ id: 'c', label: '', state: 'ringing', endAt: NOW + 1, remain: 0 },
					{ id: 'd', label: '', state: 'paused', endAt: 0, remain: 10 }
				]
			}),
			NOW
		);
		expect(due).toEqual({ random: true, timers: ['a', 'c'] });
	});

	test('a random timer still to run, paused or idle is not due', () => {
		expect(dueBy(going({ random: { phase: 'running', endAt: NOW + 1 } }), NOW).random).toBe(false);
		expect(dueBy(going({ random: { phase: 'paused', endAt: 0 } }), NOW).random).toBe(false);
		expect(dueBy(idle, NOW).random).toBe(false);
		expect(dueBy(going({ random: { phase: 'ringing' } }), NOW).random).toBe(true);
	});
});

describe("an alarm's countdown in the timers", () => {
	const countdown = {
		id: 'al1',
		label: '07:00',
		state: 'running',
		endAt: NOW + 5000,
		remain: 0,
		alarm: 'a1'
	} as const;

	test('is not sent twice: alarms.nativeList has it', () => {
		expect(nativeAlarms(going({ timers: [countdown] }), [], NOW)).toEqual([]);
	});

	test('is no running timer for the bubble, but shows while it rings', () => {
		expect(timerState(going({ timers: [countdown] }))).toMatchObject({ state: 'idle' });
		expect(timerState(going({ timers: [{ ...countdown, state: 'ringing' }] }))).toMatchObject({
			state: 'ringing',
			id: 'al1'
		});
	});

	test('is left to alarms.dismissDue', () => {
		const due = dueBy(going({ timers: [{ ...countdown, state: 'ringing' }] }), NOW + 9000);
		expect(due.timers).toEqual([]);
	});
});
