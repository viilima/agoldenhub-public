import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { CATS, dec, entry, NOW } from './fixtures.js';

const saved = (key: string): unknown => JSON.parse(localStorage.getItem(key) ?? 'null');

/** fresh state from what is saved now, and the actions on it */
async function load() {
	vi.resetModules();
	const state = await import('#lib/state/index.js');
	const actions = await import('#lib/components/log/actions.js');
	const { logView } = await import('#lib/components/log/logView.svelte.js');
	return { ...state, ...actions, logView };
}

function store(log: unknown[]): void {
	for (const k of ['ff.catsV2', 'ff.catsV3', 'ff.catsV4', 'ff.catsV5', 'ff.lunchCat'])
		localStorage.setItem(k, 'true');
	localStorage.setItem('ff.tcats', JSON.stringify(CATS));
	localStorage.setItem('ff.tlog', JSON.stringify(log));
}

beforeEach(() => {
	localStorage.clear();
	vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
	vi.useRealTimers();
});

test("at start, entries finished before today go to the archive, today's stay", async () => {
	store([
		entry({ id: 'old', start: dec(1, 9), end: dec(1, 9, 5) }),
		entry({ id: 'new', start: dec(2, 9), end: dec(2, 9, 5) }),
		entry({ id: 'live', start: dec(1, 9), end: null, ran: null, status: 'running' })
	]);
	const { startLog, timerLog } = await load();
	const stop = startLog();
	expect(timerLog.entries.map((e) => [e.id, e.archived])).toEqual([
		['old', true],
		['new', false],
		['live', false]
	]);
	expect(timerLog.get('old')?.autoArch).toBe(true);
	expect((saved('ff.tlog') as { archived: boolean }[])[0]?.archived).toBe(true);
	stop();
});

test("the minute check archives today's entries once midnight has passed", async () => {
	store([entry({ id: 'new', start: dec(2, 9), end: dec(2, 9, 5) })]);
	const { startLog, timerLog } = await load();
	const stop = startLog();
	await vi.advanceTimersByTimeAsync(11 * 3_600_000 + 59 * 60_000);
	expect(timerLog.get('new')?.archived).toBe(false);
	await vi.advanceTimersByTimeAsync(60_000);
	expect(timerLog.get('new')?.archived).toBe(true);
	stop();
});

test('stopped, nothing is checked any more', async () => {
	store([entry({ id: 'new', start: dec(2, 9), end: dec(2, 9, 5) })]);
	const { startLog, timerLog } = await load();
	startLog()();
	await vi.advanceTimersByTimeAsync(13 * 3_600_000);
	expect(timerLog.get('new')?.archived).toBe(false);
});

test('an entry an older app kept out of the archive stays until the next midnight', async () => {
	store([{ ...entry({ id: 'k', start: dec(1, 9), end: dec(1, 9, 5) }), keep: true }]);
	const { startLog, timerLog } = await load();
	const stop = startLog();
	expect(timerLog.get('k')).toMatchObject({ archived: false, restoredAt: NOW });
	expect(timerLog.get('k')).not.toHaveProperty('keep');
	stop();
});

test('Archive all finished archives finished entries only and says how many', async () => {
	store([
		entry({ id: 'a' }),
		entry({ id: 'b', status: 'cancelled' }),
		entry({ id: 'c', status: 'running', end: null, ran: null })
	]);
	const { archiveAllFinished, logView, timerLog } = await load();
	archiveAllFinished();
	expect(timerLog.entries.map((e) => e.archived)).toEqual([true, true, false]);
	expect(logView.message).toBe('Archived 2 timers.');
	archiveAllFinished();
	expect(logView.message).toBe('Nothing finished to archive.');
});

test('Delete all archived keeps the log', async () => {
	store([entry({ id: 'a', archived: true }), entry({ id: 'b' })]);
	const { deleteArchived, logView, timerLog } = await load();
	deleteArchived();
	expect(timerLog.entries.map((e) => e.id)).toEqual(['b']);
	expect(logView.message).toBe('Deleted 1 archived timer.');
});

test('a category change renames the entry, Custom keeps the name', async () => {
	store([entry({ id: 'a', label: 'Mine' })]);
	const { setEntryCategory, timerLog } = await load();
	setEntryCategory('a', 'lunch');
	expect(timerLog.get('a')).toMatchObject({ cat: 'lunch', label: 'Lunch' });
	setEntryCategory('a', 'custom');
	expect(timerLog.get('a')).toMatchObject({ cat: 'custom', label: 'Lunch' });
	setEntryCategory('a', 'gone');
	expect(timerLog.get('a')?.cat).toBe('custom');
});

test('a deleted category leaves the filter; entries naming it read as Custom', async () => {
	store([entry({ id: 'a', cat: 'reading' })]);
	localStorage.setItem('ff.fcats', JSON.stringify(['reading', 'break']));
	const { categories, deleteCategory, logView, timerLog } = await load();
	deleteCategory('reading');
	expect(categories.list.some((c) => c.id === 'reading')).toBe(false);
	expect(saved('ff.fcats')).toEqual(['break']);
	expect(categories.byId(timerLog.get('a')?.cat ?? '').name).toBe('Custom');
	expect(logView.cats).toEqual(['break']);
});

test('a new category gets an id of its own, saved with the list', async () => {
	store([]);
	const { addNewCategory } = await load();
	expect(addNewCategory('Focus', NOW, () => 0)).toBe(true);
	expect((saved('ff.tcats') as { id: string; name: string }[]).at(-1)).toEqual({
		id: `c${NOW.toString(36)}00000`,
		name: 'Focus',
		color: 5
	});
	expect(addNewCategory('focus')).toBe(false);
});

test('the CSV lists the whole log, archive included', async () => {
	store([entry({ id: 'a', archived: true }), entry({ id: 'b' })]);
	const { logCsv } = await load();
	expect(logCsv().split('\n')).toHaveLength(3);
});
