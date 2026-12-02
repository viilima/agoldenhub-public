import { isRecord } from '@agoldenhub/types';
import { beforeEach, expect, test, vi } from 'vitest';

const load = async (saved?: unknown) => {
	if (saved !== undefined) localStorage.setItem('agn.s', JSON.stringify(saved));
	const { prefs } = await import('#lib/state/prefs.svelte.js');
	const stored = await import('#lib/state/stored.js');
	prefs.load();
	return { prefs, ...stored };
};
const saved = (): Record<string, unknown> => {
	const value: unknown = JSON.parse(localStorage.getItem('agn.s') ?? '{}');
	return isRecord(value) ? value : {};
};

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});

test('12 hours of 128 kbps MP3 at half volume when nothing is stored', async () => {
	const { prefs } = await load();
	expect(prefs.hours).toBe(12);
	expect(prefs.format).toBe('mp3-128');
	expect(prefs.volume).toBe(50);
});

test('loads the stored length, type and volume', async () => {
	const { prefs } = await load({ hours: 8, fmt: 'wav', vol: 20 });
	expect(prefs.hours).toBe(8);
	expect(prefs.format).toBe('wav');
	expect(prefs.volume).toBe(20);
});

test('stored numbers above the range are brought down to its top', async () => {
	const { prefs } = await load({ hours: 1000, vol: 400 });
	expect(prefs.hours).toBe(48);
	expect(prefs.volume).toBe(100);
});

test('stored numbers below the range are brought up to its bottom', async () => {
	const { prefs } = await load({ hours: 0, vol: -4 });
	expect(prefs.hours).toBe(0.1);
	expect(prefs.volume).toBe(0);
});

test('stored values of the wrong kind give the defaults', async () => {
	const { prefs } = await load({ hours: 'long', fmt: 'flac', vol: null });
	expect(prefs.hours).toBe(12);
	expect(prefs.format).toBe('mp3-128');
	expect(prefs.volume).toBe(50);
});

test('a stored entry that is not an object gives the defaults', async () => {
	localStorage.setItem('agn.s', 'not json');
	const { prefs } = await load();
	expect(prefs.hours).toBe(12);
});

test('setHours keeps hundredths, inside 0.1 … 48, and saves them as hours', async () => {
	const { prefs, flush } = await load({ vol: 30 });
	prefs.setHours(2.3456);
	expect(prefs.hours).toBe(2.35);
	flush();
	expect(saved()).toEqual({ vol: 30, hours: 2.35 });
	prefs.setHours(99);
	expect(prefs.hours).toBe(48);
	prefs.setHours(0);
	expect(prefs.hours).toBe(0.1);
});

test('setFormat saves the type as fmt', async () => {
	const { prefs, flush } = await load();
	prefs.setFormat('mp3-192');
	flush();
	expect(prefs.format).toBe('mp3-192');
	expect(saved()).toEqual({ fmt: 'mp3-192' });
});

test('setVolume keeps whole numbers inside 0 … 100 and saves them as vol', async () => {
	const { prefs, flush } = await load();
	prefs.setVolume(33.6);
	expect(prefs.volume).toBe(34);
	prefs.setVolume(120);
	expect(prefs.volume).toBe(100);
	prefs.setVolume(-1);
	expect(prefs.volume).toBe(0);
	flush();
	expect(saved()).toEqual({ vol: 0 });
});

test('a change is saved a moment later, once', async () => {
	vi.useFakeTimers();
	try {
		const { prefs } = await load();
		prefs.setVolume(10);
		prefs.setVolume(20);
		expect(localStorage.getItem('agn.s')).toBeNull();
		await vi.advanceTimersByTimeAsync(400);
		expect(saved()).toEqual({ vol: 20 });
	} finally {
		vi.useRealTimers();
	}
});
