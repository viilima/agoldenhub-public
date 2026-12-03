import { beforeEach, expect, test, vi } from 'vitest';

const fresh = async () => {
	const { options } = await import('#lib/components/options/index.js');
	const { history } = await import('#lib/components/history/history.svelte.js');
	const actions = await import('#lib/components/history/actions.js');
	options.load();
	history.load();
	return { options, history, ...actions };
};
const entry = { at: 5, thumb: '', w: 1, h: 1, n: 0, best: null };

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});

test('History off: a finished search is not kept', async () => {
	const { keep, history } = await fresh();
	keep(entry);
	expect([history.list, localStorage.getItem('agoldenfinder:hist')]).toEqual([[], null]);
});

test('History on: it is kept and saved', async () => {
	const { keep, history, options } = await fresh();
	options.set('hist', true);
	keep(entry);
	expect(history.list).toEqual([entry]);
	expect(JSON.parse(localStorage.getItem('agoldenfinder:hist') ?? '[]')).toEqual([entry]);
});

test('turning it off asks whether to delete what is kept; yes deletes, no keeps', async () => {
	const { keep, history, options, setKeeping } = await fresh();
	options.set('hist', true);
	keep(entry);
	const ask = vi.fn(() => Promise.resolve(false));
	await setKeeping(false, ask);
	expect([ask.mock.calls[0], history.list.length, options.current.hist]).toEqual([[1], 1, false]);
	await setKeeping(false, () => Promise.resolve(true));
	expect(history.list).toEqual([]);
});

test('turning it off with nothing kept asks nothing', async () => {
	const { setKeeping } = await fresh();
	const ask = vi.fn(() => Promise.resolve(true));
	await setKeeping(false, ask);
	expect(ask).not.toHaveBeenCalled();
});
