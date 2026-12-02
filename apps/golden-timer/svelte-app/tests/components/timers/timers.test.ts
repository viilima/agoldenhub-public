import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

/** fresh timers, with the log, time's up and the random timer they work with */
async function load() {
	const { timers } = await import('#lib/components/timers/timers.svelte.js');
	const { timesUp } = await import('#lib/components/timesup/index.js');
	const { timerLog, categories } = await import('#lib/state/index.js');
	const { randomTimer } = await import('#lib/components/random/index.js');
	return { timers, timesUp, timerLog, categories, randomTimer };
}

const saved = (key: string): unknown => JSON.parse(localStorage.getItem(key) ?? 'null');
const store = (key: string, value: unknown): void => {
	localStorage.setItem(key, JSON.stringify(value));
};
const NOW = new Date(2026, 0, 1, 10, 3, 20).getTime();
const DAY = 24 * 3600 * 1000;

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
	vi.useFakeTimers();
	vi.setSystemTime(NOW);
});
afterEach(() => {
	vi.useRealTimers();
});

describe('running timers', () => {
	test('Start timer starts the 5m break: a log entry, a running timer, saved in ff.tactive', async () => {
		const { timers, timerLog } = await load();
		timers.restore();
		timers.startForm();
		const [t] = timers.list;
		expect(t).toMatchObject({ label: '5m break', cat: 'break', dur: 270_000, state: 'running' });
		expect(timerLog.get(t?.id ?? null)).toMatchObject({ src: 'custom', status: 'running' });
		expect(saved('ff.tactive')).toEqual([
			{
				id: t?.id,
				label: '5m break',
				cat: 'break',
				dur: 270_000,
				endAt: NOW + 270_000,
				remain: 270_000,
				state: 'running'
			}
		]);
		expect(timers.logIds).toEqual([t?.id]);
	});

	test('when its time is up it rings through time’s up and the log has it finished', async () => {
		const { timers, timesUp, timerLog } = await load();
		timers.restore();
		const id = timers.start({ label: 'Tea', cat: 'custom', dur: 5000 }) ?? '';
		vi.advanceTimersByTime(4999);
		expect(timers.list[0]?.state).toBe('running');
		vi.advanceTimersByTime(1);
		expect(timers.list[0]?.state).toBe('ringing');
		expect(timesUp.titles).toEqual(['Tea']);
		expect(timerLog.get(id)).toMatchObject({ status: 'completed', end: NOW + 5000, ran: 5000 });
		expect(timers.logIds).toEqual([]);
	});

	test('several run at once, each ringing at its own end', async () => {
		const { timers, timesUp } = await load();
		timers.restore();
		timers.start({ label: 'Long', cat: 'custom', dur: 9000 });
		timers.start({ label: 'Short', cat: 'custom', dur: 3000 });
		vi.advanceTimersByTime(3000);
		expect(timesUp.titles).toEqual(['Short']);
		vi.advanceTimersByTime(6000);
		expect(timesUp.titles).toEqual(['Short', 'Long']);
	});

	test('Dismiss on the card stops its ringing and removes it; Run again starts it anew', async () => {
		const { timers, timesUp } = await load();
		timers.restore();
		const a = timers.start({ label: 'A', cat: 'break', dur: 1000 }) ?? '';
		const b = timers.start({ label: 'B', cat: 'custom', dur: 1000 }) ?? '';
		vi.advanceTimersByTime(1000);
		timers.dismiss(a);
		expect(timesUp.titles).toEqual(['B']);
		timers.again(b);
		expect(timesUp.ringing).toBe(false);
		expect(timers.list).toEqual([
			expect.objectContaining({ label: 'B', cat: 'custom', dur: 1000, state: 'running' })
		]);
		expect(timers.list[0]?.id).not.toBe(b);
	});

	test('dismissing time’s up (the overlay) removes the ringing timers', async () => {
		const { timers, timesUp } = await load();
		timers.restore();
		timers.start({ label: 'A', cat: 'custom', dur: 1000 });
		vi.advanceTimersByTime(1000);
		timesUp.dismiss();
		expect(timers.list).toEqual([]);
		expect(saved('ff.tactive')).toEqual([]);
	});

	test('pause keeps what is left, resume goes on from there; the log follows', async () => {
		const { timers, timerLog } = await load();
		timers.restore();
		const id = timers.start({ label: 'A', cat: 'custom', dur: 60_000 }) ?? '';
		vi.advanceTimersByTime(20_000);
		timers.pause(id);
		expect(timers.list[0]).toMatchObject({ state: 'paused', remain: 40_000 });
		expect(timerLog.get(id)?.status).toBe('paused');
		vi.advanceTimersByTime(600_000);
		expect(timers.list[0]?.state).toBe('paused');
		timers.resume(id);
		expect(timers.list[0]).toMatchObject({ state: 'running', endAt: Date.now() + 40_000 });
		expect(timerLog.get(id)).toMatchObject({ status: 'running', pausedMs: 600_000 });
	});

	test('+1 min makes it and its log entry a minute longer, never past 24 h left', async () => {
		const { timers, timerLog } = await load();
		timers.restore();
		const id = timers.start({ label: 'A', cat: 'custom', dur: 60_000 }) ?? '';
		timers.addMinute(id);
		expect(timers.list[0]).toMatchObject({ dur: 120_000, endAt: NOW + 120_000 });
		expect(timerLog.get(id)?.dur).toBe(120_000);
		const long = timers.start({ label: 'B', cat: 'custom', dur: DAY }) ?? '';
		timers.addMinute(long);
		expect(timers.list[1]?.dur).toBe(DAY);
	});

	test('Cancel ends it in the log as cancelled and removes it', async () => {
		const { timers, timerLog } = await load();
		timers.restore();
		const id = timers.start({ label: 'A', cat: 'custom', dur: 60_000 }) ?? '';
		vi.advanceTimersByTime(10_000);
		timers.cancel(id);
		expect(timers.list).toEqual([]);
		expect(timerLog.get(id)).toMatchObject({ status: 'cancelled', ran: 10_000 });
		vi.advanceTimersByTime(60_000);
		expect(timerLog.get(id)?.status).toBe('cancelled');
	});

	test('the 21st custom timer is refused; the alarms’ countdowns are not counted', async () => {
		store('ff.tactive', [
			{
				id: 'al',
				label: 'Alarm',
				cat: 'custom',
				dur: 1,
				endAt: NOW + 9,
				state: 'running',
				alarm: 'x'
			}
		]);
		const { timers } = await load();
		timers.restore();
		for (let i = 0; i < 20; i++) timers.start({ label: `T${i}`, cat: 'custom', dur: 60_000 });
		expect(timers.list).toHaveLength(21);
		expect(timers.start({ label: 'one more', cat: 'custom', dur: 60_000 })).toBeNull();
		expect(timers.error).toBe('tooMany');
		expect(timers.list).toHaveLength(21);
	});

	test('pausing a log id that is not one of its timers touches nothing', async () => {
		const { timers, timerLog } = await load();
		timers.restore();
		const other = timerLog.start({ src: 'random', label: 'R', cat: 'random', dur: 1000 });
		timers.pause(other);
		timers.cancel(other);
		expect(timerLog.get(other)?.status).toBe('running');
	});
});

describe('the name and category of its log entry', () => {
	test('a timer renamed or recategorised on the log page shows and is saved that way', async () => {
		const { timers, timerLog, timesUp } = await load();
		timers.restore();
		const id = timers.start({ label: 'A', cat: 'custom', dur: 1000 }) ?? '';
		timerLog.edit(id, (e) => ({ ...e, label: 'Renamed', cat: 'reading' }));
		expect(timers.shown[0]).toMatchObject({ label: 'Renamed', cat: 'reading' });
		vi.advanceTimersByTime(1000);
		expect(timesUp.titles).toEqual(['Renamed']);
		expect(saved('ff.tactive')).toEqual([
			expect.objectContaining({ label: 'Renamed', cat: 'reading' })
		]);
	});
});

describe('after a reload', () => {
	const timer = (over: Record<string, unknown>) => ({
		id: 'x',
		label: 'Tea',
		cat: 'custom',
		dur: 60_000,
		endAt: NOW + 30_000,
		remain: 60_000,
		state: 'running',
		...over
	});
	const entry = (id: string, status = 'running') => ({
		id,
		src: 'custom',
		label: 'Tea',
		cat: 'custom',
		dur: 60_000,
		start: NOW - 30_000,
		status
	});

	test('a running timer goes on and rings at its end', async () => {
		store('ff.tactive', [timer({})]);
		const { timers, timesUp } = await load();
		timers.restore();
		expect(timers.list[0]?.state).toBe('running');
		expect(timers.logIds).toEqual(['x']);
		vi.advanceTimersByTime(30_000);
		expect(timesUp.titles).toEqual(['Tea']);
	});

	test('one due while the app was closed rings on start, finished in the log at its end', async () => {
		store('ff.tlog', [entry('x')]);
		store('ff.tactive', [timer({ endAt: NOW - 5000 })]);
		const { timers, timesUp, timerLog } = await load();
		timers.restore();
		expect(timers.list[0]?.state).toBe('ringing');
		expect(timesUp.titles).toEqual(['Tea']);
		expect(timerLog.get('x')).toMatchObject({ status: 'completed', end: NOW - 5000 });
		expect(timers.logIds).toEqual([]);
	});

	test('one ringing when the app closed rings again; a paused one stays paused', async () => {
		store('ff.tactive', [
			timer({ id: 'r', label: 'Rang', state: 'ringing' }),
			timer({ id: 'p', state: 'paused', remain: 5000 })
		]);
		const { timers, timesUp } = await load();
		timers.restore();
		expect(timesUp.titles).toEqual(['Rang']);
		// far past the paused one's 5 s (not a day: the ringing repeats, and a day of it is slow)
		vi.advanceTimersByTime(10 * 60_000);
		expect(timers.list.find((t) => t.id === 'p')?.state).toBe('paused');
		expect(timers.logIds).toEqual(['p']);
	});

	test('the alarms’ countdowns go on with the timers, saved with their `alarm`; their ids are kept live', async () => {
		const alarm = timer({ id: 'al', alarm: 'a1', extra: true });
		store('ff.tactive', [alarm, timer({})]);
		const { timers } = await load();
		timers.restore();
		expect(timers.list.map((t) => t.id)).toEqual(['al', 'x']);
		expect(timers.logIds).toEqual(['al', 'x']);
		timers.cancel('x');
		expect(saved('ff.tactive')).toEqual([timer({ id: 'al', alarm: 'a1' })]);
	});

	test('nothing is shown before restore', async () => {
		store('ff.tactive', [timer({})]);
		const { timers } = await load();
		expect(timers.list).toEqual([]);
	});
});

describe('the New timer card', () => {
	test('a saved form is read back: kind, length, and a category the user chose', async () => {
		store('ff.tform', { tH: '1', tM: '2', tS: '3', cat: 'reading', kind: 'custom' });
		const { timers } = await load();
		expect(timers.form).toEqual({ tH: '1', tM: '2', tS: '3', cat: 'reading', kind: 'custom' });
		expect(timers.category).toBe('reading');
		timers.setKind('b5');
		expect(timers.category).toBe('reading');
	});

	test('without a chosen category, the kind picks its own; once chosen it stays until a timer starts', async () => {
		const { timers } = await load();
		timers.restore();
		expect(timers.category).toBe('break');
		timers.setKind('lunch');
		expect(timers.category).toBe('lunch');
		timers.setKind('custom');
		expect(timers.category).toBe('custom');
		timers.setCategory('reading');
		timers.setKind('b15');
		expect(timers.category).toBe('reading');
		expect(saved('ff.tform')).toEqual({ tH: '0', tM: '5', tS: '0', cat: 'reading', kind: 'b15' });
		timers.startForm();
		expect(timers.list[0]).toMatchObject({ label: 'Reading', cat: 'reading', dur: 870_000 });
		timers.setKind('b5');
		expect(timers.category).toBe('break');
	});

	test('a deleted category reads as Custom', async () => {
		store('ff.tform', { cat: 'gone', kind: 'custom' });
		const { timers } = await load();
		expect(timers.category).toBe('custom');
	});

	test('custom: the typed name and note go to the timer and its log entry, then are cleared', async () => {
		const { timers, timerLog } = await load();
		timers.restore();
		timers.setKind('custom');
		timers.setLength('tM', '0');
		timers.setLength('tS', '45');
		timers.label = 'Tea';
		timers.notes = ' steep ';
		timers.startForm();
		const id = timers.list[0]?.id ?? '';
		expect(timers.list[0]).toMatchObject({ label: 'Tea', dur: 45_000 });
		expect(timerLog.get(id)?.notes).toBe('steep');
		expect([timers.label, timers.notes]).toEqual(['', '']);
	});

	test('custom: under a second is refused with a reason, cleared by the next kind', async () => {
		const { timers } = await load();
		timers.restore();
		timers.setKind('custom');
		timers.setLength('tM', '0');
		timers.startForm();
		expect(timers.error).toBe('tooShort');
		expect(timers.list).toEqual([]);
		timers.setKind('b5');
		expect(timers.error).toBeNull();
	});

	test('a length over 24 h becomes 24 h; a quick length fills the inputs', async () => {
		const { timers } = await load();
		timers.setLength('tH', '30');
		expect(timers.form).toMatchObject({ tH: '24', tM: '0', tS: '0' });
		timers.setQuickLength(1800);
		expect(timers.form).toMatchObject({ tH: '0', tM: '30', tS: '0' });
	});

	test('random: a length from the random timer’s own range', async () => {
		const { timers, randomTimer } = await load();
		timers.restore();
		randomTimer.setQuick({ from: 5, to: 20 });
		timers.setKind('random');
		timers.startForm(Date.now(), () => 0.999);
		expect(timers.list[0]).toMatchObject({ label: 'Random timer', cat: 'custom', dur: 20_000 });
	});
});

describe('presets', () => {
	test('Save as preset keeps the name, category and length (ff.tpresets); a tap starts it', async () => {
		const { timers } = await load();
		timers.restore();
		timers.savePreset(NOW, () => 0);
		const preset = {
			id: `${NOW.toString(36)}00000`,
			label: '5m break',
			cat: 'break',
			dur: 270_000
		};
		expect(timers.presets).toEqual([preset]);
		expect(saved('ff.tpresets')).toEqual([preset]);
		timers.startPreset(preset.id);
		expect(timers.list[0]).toMatchObject({ label: '5m break', dur: 270_000 });
		timers.removePreset(preset.id);
		expect(saved('ff.tpresets')).toEqual([]);
	});

	test('saved presets load; a 25th is refused; random cannot be one', async () => {
		store(
			'ff.tpresets',
			Array.from({ length: 24 }, (_, i) => ({ id: `p${i}`, label: 'P', cat: 'custom', dur: 1000 }))
		);
		const { timers } = await load();
		expect(timers.presets).toHaveLength(24);
		timers.savePreset();
		expect(timers.error).toBe('tooManyPresets');
		timers.removePreset('p0');
		timers.setKind('random');
		timers.savePreset();
		expect(timers.presets).toHaveLength(23);
	});

	test('an invalid custom length is not saved as a preset', async () => {
		const { timers } = await load();
		timers.setKind('custom');
		timers.setLength('tM', '0');
		timers.savePreset();
		expect(timers.error).toBe('tooShort');
		expect(timers.presets).toEqual([]);
	});
});
