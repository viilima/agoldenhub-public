import { isRecord } from '@agoldenhub/types';
import { beforeEach, expect, test, vi } from 'vitest';
import { DEFAULTS } from '#lib/components/sound/presets.js';

const load = async () => {
	const { sound } = await import('#lib/state/sound.svelte.js');
	const stored = await import('#lib/state/stored.js');
	sound.load();
	return { sound, ...stored };
};
const saved = (): Record<string, unknown> => {
	const value: unknown = JSON.parse(localStorage.getItem('agn.s') ?? '{}');
	return isRecord(value) ? value : {};
};

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});

test('starts from the defaults when nothing is stored', async () => {
	const { sound } = await load();
	expect(sound.params).toEqual(DEFAULTS);
	expect(sound.locks).toEqual({});
});

test('loads the saved sound and its locks ({ key: 1 })', async () => {
	localStorage.setItem(
		'agn.s',
		JSON.stringify({ p: { tilt: 0 }, locks: { bass: 1, nonsense: 1 } })
	);
	const { sound } = await load();
	expect(sound.params.tilt).toBe(0);
	expect(sound.isLocked('bass')).toBe(true);
	expect(sound.locks).toEqual({ bass: true });
});

test('set changes and saves the settings, keeping the rest of agn.s', async () => {
	localStorage.setItem('agn.s', JSON.stringify({ vol: 20 }));
	const { sound, flush } = await load();
	sound.set({ tilt: -3 });
	flush();
	expect(saved()).toEqual({ vol: 20, p: { ...DEFAULTS, tilt: -3 } });
});

test('toggleLock locks, unlocks, and saves the locks the old way', async () => {
	const { sound, flush } = await load();
	sound.toggleLock('low');
	flush();
	expect(saved().locks).toEqual({ low: 1 });
	sound.toggleLock('low');
	flush();
	expect(sound.isLocked('low')).toBe(false);
	expect(saved().locks).toEqual({});
});
