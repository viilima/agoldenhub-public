import { beforeEach, expect, test, vi } from 'vitest';

const load = async () => (await import('#lib/components/log/logView.svelte.js')).logView;
const saved = (key: string): unknown => JSON.parse(localStorage.getItem(key) ?? 'null');

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});

test('a new device: the log, no filter, 50 entries, today and 7 days', async () => {
	const view = await load();
	expect(view).toMatchObject({
		view: 'log',
		query: '',
		status: '',
		cats: [],
		shown: 50,
		collapsed: {},
		dayNames: {},
		histRange: '7',
		pieRange: 'day'
	});
});

test('what the earlier app saved is read back', async () => {
	localStorage.setItem('ff.fcats', JSON.stringify(['break', 'lunch']));
	localStorage.setItem('ff.collapsed', JSON.stringify({ 'Wed Dec 02 2026': true }));
	localStorage.setItem('ff.daynames', JSON.stringify({ 'Wed Dec 02 2026': 'Launch' }));
	localStorage.setItem('ff.histRange', JSON.stringify('30'));
	localStorage.setItem('ff.pieRange', JSON.stringify('life'));
	const view = await load();
	expect(view.cats).toEqual(['break', 'lunch']);
	expect(view.collapsed).toEqual({ 'Wed Dec 02 2026': true });
	expect(view.dayNames).toEqual({ 'Wed Dec 02 2026': 'Launch' });
	expect(view.histRange).toBe('30');
	expect(view.pieRange).toBe('life');
});

test('broken storage reads as a new device', async () => {
	for (const key of ['ff.fcats', 'ff.collapsed', 'ff.daynames', 'ff.histRange', 'ff.pieRange'])
		localStorage.setItem(key, '{not json');
	const view = await load();
	expect(view).toMatchObject({
		cats: [],
		collapsed: {},
		dayNames: {},
		histRange: '7',
		pieRange: 'day'
	});
});

test('a filter change starts the list over at 50', async () => {
	const view = await load();
	view.more();
	expect(view.shown).toBe(100);
	view.setQuery('x');
	expect(view.shown).toBe(50);
	view.more();
	view.setStatus('missed');
	expect(view.shown).toBe(50);
	view.more();
	view.setView('archive');
	expect(view.shown).toBe(50);
});

test('the category filter is saved, each id once', async () => {
	const view = await load();
	view.setCats(['break', 'break', 'lunch']);
	expect(saved('ff.fcats')).toEqual(['break', 'lunch']);
});

test('folding a day twice opens it again; both saved', async () => {
	const view = await load();
	view.toggleDay('Wed Dec 02 2026');
	expect(saved('ff.collapsed')).toEqual({ 'Wed Dec 02 2026': true });
	view.toggleDay('Wed Dec 02 2026');
	expect(saved('ff.collapsed')).toEqual({});
});

test('a day name is trimmed and saved; an empty one is taken away', async () => {
	const view = await load();
	view.nameDay('d', '  Launch ');
	expect(saved('ff.daynames')).toEqual({ d: 'Launch' });
	view.nameDay('d', ' ');
	expect(saved('ff.daynames')).toEqual({});
});

test("the charts' periods are saved as the earlier app wrote them", async () => {
	const view = await load();
	view.setHistRange('30');
	view.setPieRange('week');
	expect(localStorage.getItem('ff.histRange')).toBe('"30"');
	expect(localStorage.getItem('ff.pieRange')).toBe('"week"');
});

test('changing view clears the last answer', async () => {
	const view = await load();
	view.say('Archived.');
	view.setView('archive');
	expect(view.message).toBe('');
});
