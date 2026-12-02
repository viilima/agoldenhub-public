// The alarms' countdowns in the running timers (timers.svelte.ts): armed by Alarms, rung or missed, cancelled,
// dismissed from the host, and what Alarms hears back through its hooks.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { AlarmHooks } from '#lib/components/timers/index.js';

async function load() {
	const { timers } = await import('#lib/components/timers/timers.svelte.js');
	const { timesUp, keepAwake } = await import('#lib/components/timesup/index.js');
	const { timerLog } = await import('#lib/state/index.js');
	const heard: string[] = [];
	const hooks: AlarmHooks = {
		rang: (alarm, at) => heard.push(`rang ${alarm} ${String(at - NOW)}`),
		cancelled: (alarm) => heard.push(`cancelled ${alarm}`),
		rearm: () => heard.push('rearm')
	};
	return { timers, timesUp, keepAwake, timerLog, heard, hooks };
}

const saved = (key: string): unknown => JSON.parse(localStorage.getItem(key) ?? 'null');
const store = (key: string, value: unknown): void => {
	localStorage.setItem(key, JSON.stringify(value));
};
const NOW = new Date(2026, 0, 1, 10, 0, 0).getTime();
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const arm = (alarm: string, at: number) => ({ alarm, label: `⏰ ${alarm}`, at });
const countdown = (over: Record<string, unknown>) => ({
	id: 'c',
	label: '⏰ a1',
	cat: 'custom',
	dur: 60 * MIN,
	endAt: NOW + MIN,
	remain: 60 * MIN,
	state: 'running',
	alarm: 'a1',
	...over
});

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
	vi.useFakeTimers();
	vi.setSystemTime(NOW);
});
afterEach(() => {
	vi.useRealTimers();
});

describe('arming', () => {
	test('syncAlarms starts a countdown with an alarm log entry, saved with its alarm id', async () => {
		const { timers, timerLog } = await load();
		timers.restore();
		timers.syncAlarms([arm('a1', NOW + 90 * MIN)], new Set(['a1']));
		const [t] = timers.list;
		expect(t).toMatchObject({ alarm: 'a1', endAt: NOW + 90 * MIN, dur: 90 * MIN, cat: 'custom' });
		expect(timerLog.get(t?.id ?? null)).toMatchObject({
			src: 'alarm',
			label: '⏰ a1',
			status: 'running'
		});
		expect(saved('ff.tactive')).toEqual([expect.objectContaining({ alarm: 'a1' })]);
		expect(timers.logIds).toEqual([t?.id]);
	});

	test('a countdown alone holds the clock but not the wake lock', async () => {
		const { timers, keepAwake } = await load();
		const hold = vi.spyOn(keepAwake, 'hold');
		timers.restore();
		timers.syncAlarms([arm('a1', NOW + MIN)], new Set(['a1']));
		expect(hold).toHaveBeenLastCalledWith('timers', false);
		timers.start({ label: 'Tea', cat: 'custom', dur: MIN });
		expect(hold).toHaveBeenLastCalledWith('timers', true);
	});

	test('the countdown of an alarm no longer on ends, cancelled in the log; a ringing one stays', async () => {
		store('ff.tactive', [countdown({}), countdown({ id: 'r', alarm: 'a2', state: 'ringing' })]);
		store('ff.tlog', [
			{ id: 'c', src: 'alarm', label: 'x', cat: 'custom', dur: 1, start: NOW, status: 'running' }
		]);
		const { timers, timerLog } = await load();
		timers.restore();
		timers.syncAlarms([], new Set());
		expect(timers.list.map((t) => t.id)).toEqual(['r']);
		expect(timerLog.get('c')?.status).toBe('cancelled');
	});
});

describe('ringing', () => {
	test('at its time it rings through time’s up, logged done; Alarms hears it rang, then arms the next', async () => {
		store('ff.tactive', [countdown({})]);
		const { timers, timesUp, heard, hooks } = await load();
		timers.connectAlarms(hooks);
		timers.restore();
		expect(heard).toEqual(['rearm']);
		vi.advanceTimersByTime(MIN);
		expect(timers.list[0]?.state).toBe('ringing');
		expect(timesUp.titles).toEqual(['⏰ a1']);
		expect(heard).toEqual(['rearm', `rang a1 ${String(MIN)}`, 'rearm']);
	});

	test('found more than 15 min past its time: logged missed, no ringing, gone', async () => {
		store('ff.tactive', [countdown({ endAt: NOW - 16 * MIN })]);
		store('ff.tlog', [
			{
				id: 'c',
				src: 'alarm',
				label: 'x',
				cat: 'custom',
				dur: 1,
				start: NOW - DAY,
				status: 'running'
			}
		]);
		const { timers, timesUp, timerLog, heard, hooks } = await load();
		timers.connectAlarms(hooks);
		timers.restore();
		expect(timers.list).toEqual([]);
		expect(timesUp.ringing).toBe(false);
		expect(timerLog.get('c')).toMatchObject({ status: 'missed', end: NOW - 16 * MIN });
		expect(heard).toEqual([`rang a1 ${String(-16 * MIN)}`, 'rearm', 'rearm']);
	});

	test('found 15 min past its time: it still rings', async () => {
		store('ff.tactive', [countdown({ endAt: NOW - 15 * MIN })]);
		const { timers, timesUp } = await load();
		timers.restore();
		expect(timers.list[0]?.state).toBe('ringing');
		expect(timesUp.ringing).toBe(true);
	});

	test('Dismiss (on the card or the overlay) lets Alarms arm the next; no Run again', async () => {
		store('ff.tactive', [
			countdown({ state: 'ringing' }),
			countdown({ id: 'd', state: 'ringing' })
		]);
		const { timers, timesUp, heard, hooks } = await load();
		timers.connectAlarms(hooks);
		timers.restore();
		heard.length = 0;
		timers.again('c');
		expect(timers.list).toHaveLength(2);
		timers.dismiss('c');
		expect(heard).toEqual(['rearm']);
		timesUp.dismiss();
		expect(timers.list).toEqual([]);
		expect(heard).toEqual(['rearm', 'rearm']);
	});
});

describe('Cancel, pause and +1 min', () => {
	test('Cancel on a countdown: logged cancelled, and Alarms hears it (to switch the alarm off)', async () => {
		store('ff.tactive', [countdown({})]);
		store('ff.tlog', [
			{ id: 'c', src: 'alarm', label: 'x', cat: 'custom', dur: 1, start: NOW, status: 'running' }
		]);
		const { timers, timerLog, heard, hooks } = await load();
		timers.connectAlarms(hooks);
		timers.restore();
		heard.length = 0;
		timers.cancel('c');
		expect(timers.list).toEqual([]);
		expect(timerLog.get('c')?.status).toBe('cancelled');
		expect(heard).toEqual(['cancelled a1', 'rearm']);
	});

	test('a countdown cannot be paused or made longer', async () => {
		store('ff.tactive', [countdown({})]);
		const { timers } = await load();
		timers.restore();
		timers.pause('c');
		timers.addMinute('c');
		expect(timers.list[0]).toMatchObject({ state: 'running', endAt: NOW + MIN });
	});
});

describe('dismissAlarmsDue (the alarm notification’s Dismiss)', () => {
	test('ends every countdown due by then and every one ringing; timers and later ones stay', async () => {
		store('ff.tactive', [
			countdown({ id: 'due', endAt: NOW + MIN }),
			countdown({ id: 'ring', alarm: 'a2', state: 'ringing' }),
			countdown({ id: 'later', alarm: 'a3', endAt: NOW + 9 * MIN }),
			countdown({ id: 'tea', label: 'Tea', alarm: undefined, state: 'ringing' })
		]);
		const { timers, timesUp, heard, hooks } = await load();
		timers.connectAlarms(hooks);
		timers.restore();
		heard.length = 0;
		expect(timers.dismissAlarmsDue(NOW + 2 * MIN)).toBe(2);
		expect(timers.list.map((t) => t.id)).toEqual(['later', 'tea']);
		expect(timesUp.titles).toEqual(['Tea']);
		expect(heard).toEqual([`rang a1 ${String(MIN)}`, 'rearm']);
		expect(timers.dismissAlarmsDue(NOW)).toBe(0);
	});
});
