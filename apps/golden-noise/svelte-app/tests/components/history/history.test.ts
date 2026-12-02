import { isRecord } from '@agoldenhub/types';
import { beforeEach, expect, test, vi } from 'vitest';
import type { HistoryEntry } from '#lib/components/history/saved.js';
import { DEFAULTS, type SoundParams } from '#lib/components/sound/presets.js';

// the history is a singleton that reads agn.s: each test loads a fresh one
const load = async () => {
	const { history } = await import('#lib/components/history/history.svelte.js');
	const { flush } = await import('#lib/state/stored.js');
	history.load();
	return { history, flush };
};
const saved = (): Record<string, unknown> => {
	const value: unknown = JSON.parse(localStorage.getItem('agn.s') ?? '{}');
	return isRecord(value) ? value : {};
};
const savedHistory = (): unknown[] => {
	const hist = saved().hist;
	return Array.isArray(hist) ? hist : [];
};
const sound = (tilt: number): SoundParams => ({ ...DEFAULTS, tilt });
const entry = (id: string, tilt: number, fav = false): HistoryEntry => ({
	id,
	p: { tilt },
	fav,
	t: 1,
	name: `n${id}`
});
const storeHistory = (list: HistoryEntry[], view?: string): void => {
	localStorage.setItem('agn.s', JSON.stringify({ hist: list, histView: view }));
};

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});

test('starts empty, showing All, when agn.s holds nothing', async () => {
	const { history } = await load();
	expect(history.list).toEqual([]);
	expect(history.view).toBe('all');
});

test('loads the saved list and view from agn.s', async () => {
	storeHistory([entry('a', 0), entry('b', -3, true)], 'fav');
	const { history } = await load();
	expect(history.list.map((e) => e.id)).toEqual(['a', 'b']);
	expect(history.list[1]?.fav).toBe(true);
	expect(history.view).toBe('fav');
});

test('an unknown saved view shows All', async () => {
	storeHistory([], 'recent');
	const { history } = await load();
	expect(history.view).toBe('all');
});

test('keep puts a new sound at the top and saves it in agn.s', async () => {
	storeHistory([entry('a', 0)]);
	const { history, flush } = await load();
	history.keep(sound(-3), 'Pink', 1000);
	flush();
	expect(history.list.map((e) => e.name)).toEqual(['Pink', 'na']);
	expect(savedHistory()).toHaveLength(2);
	expect(savedHistory()[0]).toMatchObject({ name: 'Pink', t: 1000, fav: false });
});

test('keep leaves the rest of agn.s as it was', async () => {
	localStorage.setItem('agn.s', JSON.stringify({ vol: 20 }));
	const { history, flush } = await load();
	history.keep(sound(-3), 'Pink', 1000);
	flush();
	expect(saved().vol).toBe(20);
});

test('the same sound twice in a row is kept once', async () => {
	const { history } = await load();
	history.keep(sound(-3), 'Pink', 1000);
	history.keep(sound(-3), 'Pink', 2000);
	expect(history.list).toHaveLength(1);
	expect(history.list[0]?.t).toBe(1000);
});

test('a sound already in the list moves to the top, keeping its name', async () => {
	const { history } = await load();
	history.keep(sound(-3), 'Pink', 1000);
	history.keep(sound(0), 'White', 2000);
	history.keep(sound(-3), 'Other name', 3000);
	expect(history.list.map((e) => e.name)).toEqual(['Pink', 'White']);
	expect(history.list[0]?.t).toBe(3000);
});

test('a loaded sound is not kept again for being loaded', async () => {
	storeHistory([entry('a', 0), entry('b', -3)]);
	const { history } = await load();
	history.loaded(sound(-3));
	history.keep(sound(-3), 'Pink', 5000);
	expect(history.list.map((e) => e.id)).toEqual(['a', 'b']);
});

test('after a loaded sound, a different one is kept', async () => {
	storeHistory([entry('a', 0)]);
	const { history } = await load();
	history.loaded(sound(0));
	history.keep(sound(-3), 'Pink', 5000);
	expect(history.list.map((e) => e.name)).toEqual(['Pink', 'na']);
});

test('setView changes the view and saves it as histView', async () => {
	const { history, flush } = await load();
	history.setView('fav');
	flush();
	expect(history.view).toBe('fav');
	expect(saved().histView).toBe('fav');
});

test('toggleFavorite stars an entry, then unstars it, saving each time', async () => {
	storeHistory([entry('a', 0), entry('b', -3)]);
	const { history, flush } = await load();
	history.toggleFavorite('b');
	flush();
	expect(history.list.map((e) => e.fav)).toEqual([false, true]);
	expect(savedHistory()[1]).toMatchObject({ id: 'b', fav: true });
	history.toggleFavorite('b');
	expect(history.list[1]?.fav).toBe(false);
});

test('rename trims the name and saves it', async () => {
	storeHistory([entry('a', 0)]);
	const { history, flush } = await load();
	history.rename('a', '  Rainy night  ');
	flush();
	expect(history.list[0]?.name).toBe('Rainy night');
	expect(savedHistory()[0]).toMatchObject({ name: 'Rainy night' });
});

test('rename keeps at most 60 characters', async () => {
	storeHistory([entry('a', 0)]);
	const { history } = await load();
	history.rename('a', 'x'.repeat(61));
	expect(history.list[0]?.name).toBe('x'.repeat(60));
});

test('rename ignores an empty or blank name', async () => {
	storeHistory([entry('a', 0)]);
	const { history } = await load();
	history.rename('a', '');
	history.rename('a', '   ');
	expect(history.list[0]?.name).toBe('na');
});

test('remove takes the entry out and saves the list', async () => {
	storeHistory([entry('a', 0), entry('b', -3)]);
	const { history, flush } = await load();
	history.remove('a');
	flush();
	expect(history.list.map((e) => e.id)).toEqual(['b']);
	expect(savedHistory()).toHaveLength(1);
});

test('a removed sound that was the last one kept can be kept again at once', async () => {
	const { history } = await load();
	history.keep(sound(-3), 'Pink', 1000);
	const id = history.list[0]?.id ?? '';
	history.remove(id);
	history.keep(sound(-3), 'Pink', 2000);
	expect(history.list).toHaveLength(1);
});

test('clearOthers removes every non-favorite and says how many went', async () => {
	storeHistory([entry('a', 0), entry('b', -3, true), entry('c', 3)]);
	const { history, flush } = await load();
	expect(history.clearOthers()).toBe(2);
	flush();
	expect(history.list.map((e) => e.id)).toEqual(['b']);
	expect(savedHistory()).toHaveLength(1);
});

test('clearOthers with only favorites removes nothing', async () => {
	storeHistory([entry('b', -3, true)]);
	const { history } = await load();
	expect(history.clearOthers()).toBe(0);
	expect(history.list.map((e) => e.id)).toEqual(['b']);
});
