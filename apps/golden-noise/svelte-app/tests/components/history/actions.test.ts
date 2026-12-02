import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { HistoryEntry } from '#lib/components/history/saved.js';
import { DEFAULTS, RANDOM_KEYS, type SoundParams } from '#lib/components/sound/presets.js';

// History, the sound and the toast are singletons: each test loads fresh ones
const load = async () => {
	const actions = await import('#lib/components/history/actions.js');
	const { history } = await import('#lib/components/history/history.svelte.js');
	const { sound, toast } = await import('#lib/state/index.js');
	sound.load();
	history.load();
	return { ...actions, history, sound, toast };
};
/** the settings an entry keeps: what Randomize can change */
const kept = (changes: Partial<SoundParams>): Partial<SoundParams> => {
	const p: SoundParams = { ...DEFAULTS, ...changes };
	return Object.fromEntries(RANDOM_KEYS.map((key) => [key, p[key]]));
};
const entry = (id: string, changes: Partial<SoundParams>, fav = false): HistoryEntry => ({
	id,
	p: kept(changes),
	fav,
	t: 1,
	name: `n${id}`
});
const storeHistory = (list: HistoryEntry[]): void => {
	localStorage.setItem('agn.s', JSON.stringify({ hist: list }));
};

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
	vi.useFakeTimers();
});
afterEach(() => {
	vi.useRealTimers();
});

test('a sound is kept only once it has stayed the same for 2.5 s', async () => {
	const { soundChanged, history } = await load();
	soundChanged();
	vi.advanceTimersByTime(2499);
	expect(history.list).toEqual([]);
	vi.advanceTimersByTime(1);
	expect(history.list).toHaveLength(1);
});

test('a change inside the 2.5 s starts the wait again, and only the last sound is kept', async () => {
	const { soundChanged, history, sound } = await load();
	soundChanged();
	vi.advanceTimersByTime(2000);
	sound.set({ tilt: -3 });
	soundChanged();
	vi.advanceTimersByTime(2000);
	expect(history.list).toEqual([]);
	vi.advanceTimersByTime(500);
	expect(history.list.map((e) => e.name)).toEqual(['Pink']);
});

test('a kept sound is named after its colour', async () => {
	const { soundChanged, history } = await load();
	soundChanged();
	vi.advanceTimersByTime(2500);
	expect(history.list[0]?.name).toBe('Brown');
});

test('a sound that is no named colour is kept as "Custom"', async () => {
	const { soundChanged, history, sound } = await load();
	sound.set({ bass: 4 });
	soundChanged();
	vi.advanceTimersByTime(2500);
	expect(history.list[0]?.name).toBe('Custom');
});

test('a kept sound is stamped with the time it settled', async () => {
	const { soundChanged, history } = await load();
	soundChanged(() => 42_000);
	vi.advanceTimersByTime(2500);
	expect(history.list[0]?.t).toBe(42_000);
});

test('load sets the entry’s settings', async () => {
	storeHistory([entry('a', { tilt: 0, grain: 'velvet', bass: 3 })]);
	const { load: loadEntry, sound } = await load();
	loadEntry('a');
	expect(sound.params).toMatchObject({ tilt: 0, grain: 'velvet', bass: 3 });
});

test('load keeps the current loudness in the file', async () => {
	storeHistory([entry('a', { tilt: 0 })]);
	const { load: loadEntry, sound } = await load();
	sound.set({ level: 50 });
	loadEntry('a');
	expect(sound.params.level).toBe(50);
});

test('a loaded sound is not kept again for being loaded', async () => {
	storeHistory([entry('a', { tilt: 0 }), entry('b', { tilt: -3 })]);
	const { load: loadEntry, soundChanged, history } = await load();
	loadEntry('b');
	soundChanged();
	vi.advanceTimersByTime(2500);
	expect(history.list.map((e) => e.id)).toEqual(['a', 'b']);
});

test('load of an id that is not in the list changes nothing', async () => {
	storeHistory([entry('a', { tilt: 0 })]);
	const { load: loadEntry, sound } = await load();
	loadEntry('zz');
	expect(sound.params).toEqual(DEFAULTS);
});

test('remove deletes the entry and says so', async () => {
	storeHistory([entry('a', { tilt: 0 })]);
	const { remove, history, toast } = await load();
	remove('a');
	expect(history.list).toEqual([]);
	expect(toast.message).toBe('Deleted from history.');
});

test('clearOthers says how many went', async () => {
	storeHistory([entry('a', { tilt: 0 }), entry('b', { tilt: -3 }, true), entry('c', { tilt: 3 })]);
	const { clearOthers, toast } = await load();
	clearOthers();
	expect(toast.message).toBe('2 removed; favorites kept.');
});

test('clearOthers with nothing to remove says nothing', async () => {
	storeHistory([entry('b', { tilt: -3 }, true)]);
	const { clearOthers, toast } = await load();
	clearOthers();
	expect(toast.shown).toBe(false);
});

test('while the file is being made an entry can’t be loaded, and the sound stays one to keep', async () => {
	storeHistory([entry('a', { tilt: 3 })]);
	const { load: loadEntry, soundChanged, history, sound } = await load();
	const { making } = await import('#lib/components/file/making.svelte.js');
	making.busy = true;
	loadEntry('a');
	making.busy = false;
	expect(sound.params.tilt).toBe(DEFAULTS.tilt);
	soundChanged();
	vi.advanceTimersByTime(2500);
	expect(history.list.map((e) => e.p.tilt)).toEqual([DEFAULTS.tilt, 3]);
});
