import { beforeEach, expect, test, vi } from 'vitest';

const load = async () => await import('#lib/state/timerLog.svelte.js');
const saved = (key: string): unknown => JSON.parse(localStorage.getItem(key) ?? 'null');
const T0 = 1_796_000_000_000;
const done = (): void => {
	for (const k of ['ff.catsV2', 'ff.catsV3', 'ff.catsV4', 'ff.catsV5', 'ff.lunchCat'])
		localStorage.setItem(k, 'true');
};

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});

test('a new device: an empty log and the default categories, the one-time steps noted as done', async () => {
	const { categories, timerLog } = await load();
	expect(timerLog.entries).toEqual([]);
	expect(categories.list.map((c) => c.id)).toContain('random');
	expect(saved('ff.tcats')).toEqual(categories.list);
	expect(saved('ff.catsV5')).toBe(true);
});

test('an earlier V1 device: Focus becomes Custom in the log and the saved form', async () => {
	localStorage.setItem('ff.tcats', JSON.stringify([{ id: 'focus', name: 'Focus', color: 1 }]));
	localStorage.setItem(
		'ff.tlog',
		JSON.stringify([{ id: 'e', start: T0, cat: 'focus', status: 'completed' }])
	);
	localStorage.setItem('ff.tform', JSON.stringify({ cat: 'focus' }));
	const { categories, timerLog } = await load();
	expect(timerLog.entries[0]?.cat).toBe('custom');
	expect(categories.list.some((c) => c.id === 'focus')).toBe(false);
	expect(saved('ff.tform')).toEqual({ cat: 'custom' });
	expect((saved('ff.tlog') as { cat: string }[])[0]?.cat).toBe('custom');
});

test('with every step done, saved categories and log are read as they are and nothing is written', async () => {
	done();
	localStorage.setItem('ff.tcats', JSON.stringify([{ id: 'custom', name: 'Mine', color: 4 }]));
	const before = localStorage.length;
	const { categories } = await load();
	expect(categories.list).toEqual([{ id: 'custom', name: 'Mine', color: 4 }]);
	expect(localStorage.length).toBe(before);
});

test('a timer through its life in the log, saved after each change', async () => {
	done();
	const { timerLog } = await load();
	const id = timerLog.start(
		{ src: 'custom', label: 'Tea', cat: 'break', dur: 60_000 },
		T0,
		() => 0
	);
	expect(timerLog.get(id)).toMatchObject({ status: 'running', start: T0, label: 'Tea' });
	timerLog.pause(id, T0 + 10_000);
	timerLog.resume(id, T0 + 20_000);
	timerLog.addTime(id, 60_000);
	timerLog.finish(id, 'completed', T0 + 130_000);
	expect(timerLog.get(id)).toMatchObject({
		status: 'completed',
		dur: 120_000,
		ran: 120_000,
		pausedMs: 10_000
	});
	expect(saved('ff.tlog')).toEqual(timerLog.entries);
});

test('settle finishes or cancels what nothing goes on with, and leaves the rest', async () => {
	done();
	localStorage.setItem(
		'ff.tlog',
		JSON.stringify([
			{ id: 'over', start: T0, dur: 1000, status: 'running' },
			{ id: 'going', start: T0, dur: 1000, status: 'running' },
			{ id: 'cut', start: T0, dur: 999_999, status: 'running' }
		])
	);
	const { timerLog } = await load();
	timerLog.settle(new Set(['going']), T0 + 5000);
	expect(timerLog.entries.map((e) => e.status)).toEqual(['completed', 'running', 'cancelled']);
});

test('editAll changes or deletes entries; unknown ids change nothing', async () => {
	done();
	const { timerLog } = await load();
	const a = timerLog.start({ src: 'custom', label: 'A', cat: 'custom', dur: 1 }, T0, () => 0.1);
	const b = timerLog.start({ src: 'custom', label: 'B', cat: 'custom', dur: 1 }, T0, () => 0.2);
	timerLog.edit('nope', (e) => ({ ...e, label: 'x' }));
	timerLog.editAll((e) => (e.id === a ? null : { ...e, notes: 'kept' }));
	expect(timerLog.entries.map((e) => [e.id, e.notes])).toEqual([[b, 'kept']]);
});

test('categories are replaced whole and saved', async () => {
	done();
	const { categories } = await load();
	categories.set([{ id: 'custom', name: 'Custom', color: 0 }]);
	expect(saved('ff.tcats')).toEqual([{ id: 'custom', name: 'Custom', color: 0 }]);
	expect(categories.byId('gone').id).toBe('custom');
});
