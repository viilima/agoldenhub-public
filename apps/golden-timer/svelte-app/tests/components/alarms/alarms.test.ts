import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

/** fresh alarms, with the timers, the log and time's up they work with; started as App starts them */
async function load(start = true) {
	const { alarms } = await import('#lib/components/alarms/alarms.svelte.js');
	const { timers } = await import('#lib/components/timers/index.js');
	const { timesUp } = await import('#lib/components/timesup/index.js');
	const { timerLog } = await import('#lib/state/index.js');
	if (start) {
		alarms.restore();
		timers.restore();
	}
	return { alarms, timers, timesUp, timerLog };
}

const saved = (key: string): unknown => JSON.parse(localStorage.getItem(key) ?? 'null');
const store = (key: string, value: unknown): void => {
	localStorage.setItem(key, JSON.stringify(value));
};
// local times, away from any daylight-saving change: Thursday 1 January 2026
const at = (day: number, h: number, m = 0): number => new Date(2026, 0, day, h, m).getTime();
const NOW = at(1, 10, 3) + 20_000;
const MIN = 60_000;
const alarm = (over: Record<string, unknown> = {}) => ({
	id: 'a1',
	time: '10:04',
	name: 'Tea',
	days: [],
	on: true,
	last: NOW - MIN,
	...over
});
/** the countdowns in the running timers */
const countdowns = (list: readonly { alarm?: string }[]) =>
	list.filter((t) => t.alarm !== undefined);

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
	vi.useFakeTimers();
	vi.setSystemTime(NOW);
});
afterEach(() => {
	vi.useRealTimers();
});

describe('at start', () => {
	test('saved alarms load; each switched-on one gets a countdown to its next ring, logged as an alarm', async () => {
		store('ff.alarms', [
			alarm(),
			alarm({ id: 'a2', time: '07:30', days: [5] }),
			alarm({ id: 'a3', on: false })
		]);
		const { alarms, timers, timerLog } = await load();
		expect(alarms.list.map((a) => a.id)).toEqual(['a1', 'a2', 'a3']);
		expect(timers.list.map((t) => [t.alarm, t.endAt, t.label])).toEqual([
			['a1', at(1, 10, 4), '⏰ Tea · 10:04'],
			['a2', at(2, 7, 30), '⏰ Tea · 07:30']
		]);
		expect(timerLog.get(timers.list[0]?.id ?? null)).toMatchObject({
			src: 'alarm',
			status: 'running'
		});
	});

	test('a countdown saved before the app closed goes on; no second one is made', async () => {
		store('ff.alarms', [alarm()]);
		store('ff.tactive', [
			{
				id: 'c',
				label: 'L',
				cat: 'custom',
				dur: MIN,
				endAt: at(1, 10, 4),
				remain: MIN,
				state: 'running',
				alarm: 'a1'
			}
		]);
		const { timers } = await load();
		expect(timers.list.map((t) => t.id)).toEqual(['c']);
	});

	test('restored after the timers, it still arms', async () => {
		store('ff.alarms', [alarm()]);
		const { alarms, timers } = await load(false);
		timers.restore();
		expect(timers.list).toEqual([]);
		alarms.restore();
		expect(countdowns(timers.list)).toHaveLength(1);
	});

	test('a “last rang” in the future (a clock set back) becomes now, so no day is skipped', async () => {
		store('ff.alarms', [alarm({ last: at(3, 0) })]);
		const { alarms, timers } = await load();
		expect(alarms.list[0]?.last).toBe(NOW);
		expect(timers.list[0]?.endAt).toBe(at(1, 10, 4));
	});
});

describe('ringing', () => {
	test('a one-time alarm rings at its time through time’s up, logged done, then switches itself off', async () => {
		store('ff.alarms', [alarm()]);
		const { alarms, timers, timesUp, timerLog } = await load();
		const id = timers.list[0]?.id ?? '';
		await vi.advanceTimersByTimeAsync(40_000);
		expect(timesUp.titles).toEqual(['⏰ Tea · 10:04']);
		expect(timerLog.get(id)).toMatchObject({ status: 'completed', end: at(1, 10, 4) });
		expect(alarms.list[0]).toMatchObject({ on: false, last: at(1, 10, 4) });
		expect(saved('ff.alarms')).toEqual([alarm({ on: false, last: at(1, 10, 4) })]);
		timers.dismiss(id);
		expect(timers.list).toEqual([]);
	});

	test('a repeating alarm stays on; once dismissed, it counts down to its next day', async () => {
		store('ff.alarms', [alarm({ days: [4, 5] })]);
		const { alarms, timers } = await load();
		const id = timers.list[0]?.id ?? '';
		await vi.advanceTimersByTimeAsync(40_000);
		expect(alarms.list[0]?.on).toBe(true);
		expect(countdowns(timers.list)).toHaveLength(1);
		timers.dismiss(id);
		expect(timers.list.map((t) => [t.alarm, t.endAt])).toEqual([['a1', at(2, 10, 4)]]);
	});

	test('missed by more than 15 min (app closed): logged missed, no ringing; a one-time alarm goes off', async () => {
		store('ff.alarms', [alarm({ time: '09:47' })]);
		store('ff.tlog', [
			{
				id: 'c',
				src: 'alarm',
				label: 'L',
				cat: 'custom',
				dur: MIN,
				start: at(1, 9),
				status: 'running'
			}
		]);
		store('ff.tactive', [
			{
				id: 'c',
				label: 'L',
				cat: 'custom',
				dur: MIN,
				endAt: at(1, 9, 47),
				remain: MIN,
				state: 'running',
				alarm: 'a1'
			}
		]);
		const { alarms, timers, timesUp, timerLog } = await load();
		expect(timesUp.ringing).toBe(false);
		expect(timerLog.get('c')).toMatchObject({ status: 'missed', end: at(1, 9, 47) });
		expect(alarms.list[0]?.on).toBe(false);
		expect(timers.list).toEqual([]);
	});

	test('a repeating alarm missed goes on to its next day at once', async () => {
		store('ff.alarms', [alarm({ time: '09:47', days: [0, 1, 2, 3, 4, 5, 6] })]);
		store('ff.tactive', [
			{
				id: 'c',
				label: 'L',
				cat: 'custom',
				dur: MIN,
				endAt: at(1, 9, 47),
				remain: MIN,
				state: 'running',
				alarm: 'a1'
			}
		]);
		const { timers } = await load();
		expect(timers.list.map((t) => t.endAt)).toEqual([at(2, 9, 47)]);
	});

	test('Cancel on its countdown switches the alarm off', async () => {
		store('ff.alarms', [alarm({ days: [1, 2] })]);
		const { alarms, timers, timerLog } = await load();
		const id = timers.list[0]?.id ?? '';
		timers.cancel(id);
		expect(alarms.list[0]?.on).toBe(false);
		expect(timerLog.get(id)?.status).toBe('cancelled');
		expect(timers.list).toEqual([]);
	});
});

describe('the card’s controls', () => {
	test('Add alarm: switched on, saved in the earlier shape, counting down; name and days cleared', async () => {
		const { alarms, timers } = await load();
		alarms.time = '06:45';
		alarms.name = ' Gym ';
		alarms.toggleDay(5);
		alarms.toggleDay(1);
		alarms.add(NOW, () => 0);
		const made = {
			id: `${NOW.toString(36)}00000`,
			time: '06:45',
			name: 'Gym',
			days: [1, 5],
			on: true,
			last: NOW
		};
		expect(saved('ff.alarms')).toEqual([made]);
		expect(timers.list[0]).toMatchObject({ alarm: made.id, endAt: at(2, 6, 45) });
		expect([alarms.time, alarms.name, alarms.days]).toEqual(['06:45', '', []]);
	});

	test('no time, or a 31st alarm: refused with a reason', async () => {
		store(
			'ff.alarms',
			Array.from({ length: 30 }, (_, i) => alarm({ id: `a${String(i)}`, on: false }))
		);
		const { alarms } = await load();
		alarms.add();
		expect(alarms.error).toBe('tooMany');
		alarms.time = '';
		alarms.add();
		expect(alarms.error).toBe('noTime');
		expect(alarms.list).toHaveLength(30);
	});

	test('the switch: off ends its countdown (cancelled); on arms one from now', async () => {
		store('ff.alarms', [alarm()]);
		const { alarms, timers, timerLog } = await load();
		const id = timers.list[0]?.id ?? '';
		alarms.setOn('a1', false);
		expect(timers.list).toEqual([]);
		expect(timerLog.get(id)?.status).toBe('cancelled');
		vi.setSystemTime(NOW + 5000);
		alarms.setOn('a1', true);
		expect(alarms.list[0]).toMatchObject({ on: true, last: NOW + 5000 });
		expect(timers.list[0]?.endAt).toBe(at(1, 10, 4));
	});

	test('Delete removes it and its countdown', async () => {
		store('ff.alarms', [alarm(), alarm({ id: 'a2' })]);
		const { alarms, timers } = await load();
		alarms.remove('a1');
		expect(saved('ff.alarms')).toEqual([alarm({ id: 'a2' })]);
		expect(timers.list.map((t) => t.alarm)).toEqual(['a2']);
	});

	test('the list is shown earliest first; the next ring is known for those on', async () => {
		store('ff.alarms', [
			alarm({ id: 'late', time: '22:00' }),
			alarm({ id: 'early', time: '05:00', on: false })
		]);
		const { alarms } = await load();
		expect(alarms.sorted.map((a) => a.id)).toEqual(['early', 'late']);
		expect(alarms.sorted.map((a) => alarms.next(a, NOW))).toEqual([null, at(1, 22)]);
	});
});

describe('for the host', () => {
	test('nativeList: each countdown, and a repeating alarm’s next four', async () => {
		store('ff.alarms', [alarm(), alarm({ id: 'a2', time: '07:30', days: [1] })]);
		const { alarms } = await load();
		expect(alarms.nativeList(NOW)).toEqual([
			{ at: at(1, 10, 4), label: '⏰ Tea · 10:04', alarm: true },
			{ at: at(5, 7, 30), label: '⏰ Tea · 07:30', alarm: true },
			{ at: at(12, 7, 30), label: '⏰ Tea · 07:30', alarm: true },
			{ at: at(19, 7, 30), label: '⏰ Tea · 07:30', alarm: true },
			{ at: at(26, 7, 30), label: '⏰ Tea · 07:30', alarm: true }
		]);
	});

	test('dismissDue: what was due by then ends (a one-time alarm off, a repeating one armed again)', async () => {
		store('ff.alarms', [alarm(), alarm({ id: 'a2', days: [4, 5] })]);
		const { alarms, timers, timesUp } = await load();
		// dismissed on the phone at 10:04:30; the page hears of it a little later
		vi.setSystemTime(at(1, 10, 5));
		expect(alarms.dismissDue(at(1, 10, 4) + 30_000)).toBe(2);
		expect(timesUp.ringing).toBe(false);
		expect(alarms.list.map((a) => a.on)).toEqual([false, true]);
		expect(timers.list.map((t) => [t.alarm, t.endAt])).toEqual([['a2', at(2, 10, 4)]]);
		expect(alarms.dismissDue(at(1, 10, 5))).toBe(0);
	});
});
