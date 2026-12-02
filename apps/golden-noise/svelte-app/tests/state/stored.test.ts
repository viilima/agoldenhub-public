import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const load = async () => await import('#lib/state/stored.js');

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
	vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

test('reads what agn.s holds; nothing, or something that is no object, reads as empty', async () => {
	localStorage.setItem('agn.s', JSON.stringify({ vol: 30 }));
	expect((await load()).stored()).toEqual({ vol: 30 });
	vi.resetModules();
	localStorage.setItem('agn.s', 'not json');
	expect((await load()).stored()).toEqual({});
	vi.resetModules();
	localStorage.setItem('agn.s', '[1]');
	expect((await load()).stored()).toEqual({});
});

test('a change is merged in and saved a moment after the last one, keeping fields it doesn’t know', async () => {
	localStorage.setItem('agn.s', JSON.stringify({ vol: 30, oldField: 'kept' }));
	const { store, SAVE_DELAY_MS } = await load();
	store({ vol: 40 });
	store({ hours: 8 });
	expect(JSON.parse(localStorage.getItem('agn.s') ?? '{}')).toEqual({ vol: 30, oldField: 'kept' });
	vi.advanceTimersByTime(SAVE_DELAY_MS);
	expect(JSON.parse(localStorage.getItem('agn.s') ?? '{}')).toEqual({
		vol: 40,
		hours: 8,
		oldField: 'kept'
	});
});

test('a field set to undefined is removed', async () => {
	localStorage.setItem('agn.s', JSON.stringify({ spkKey: 'x', vol: 1 }));
	const { store, flush } = await load();
	store({ spkKey: undefined });
	flush();
	expect(JSON.parse(localStorage.getItem('agn.s') ?? '{}')).toEqual({ vol: 1 });
});

test('flush saves at once', async () => {
	const { store, flush } = await load();
	store({ vol: 5 });
	flush();
	expect(JSON.parse(localStorage.getItem('agn.s') ?? '{}')).toEqual({ vol: 5 });
});
