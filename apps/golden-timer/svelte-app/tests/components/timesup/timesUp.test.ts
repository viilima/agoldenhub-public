import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { LOOP_MS, TEST_MS } from '#lib/components/timesup/sounds.js';
import { fakeAudio, fakeMedia, fakeVibrate, removeVibrate } from './fakes.js';

const load = async () => (await import('#lib/components/timesup/timesUp.svelte.js')).timesUp;

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
	vi.useFakeTimers();
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	removeVibrate();
});

test('the saved settings as the earlier app kept them', async () => {
	localStorage.setItem('ff.flash', 'true');
	localStorage.setItem('ff.avol', '35');
	const timesUp = await load();
	expect(timesUp.flash).toBe(true);
	expect(timesUp.volume).toBe(35);
});

test('settings are off and full volume when nothing (or something broken) is saved', async () => {
	localStorage.setItem('ff.flash', 'yes');
	localStorage.setItem('ff.avol', '{');
	const timesUp = await load();
	expect(timesUp.flash).toBe(false);
	expect(timesUp.volume).toBe(100);
});

test('ring rings once for everything that is done, until the last one is released', async () => {
	const tones = fakeAudio();
	const vibrate = fakeVibrate();
	const timesUp = await load();
	const first = timesUp.ring({ title: 'Random timer' });
	const second = timesUp.ring({ title: 'Tea' });
	expect(timesUp.ringing).toBe(true);
	expect(timesUp.titles).toEqual(['Random timer', 'Tea']);
	expect(tones).toHaveLength(3);
	timesUp.release(first);
	expect(timesUp.titles).toEqual(['Tea']);
	vi.advanceTimersByTime(LOOP_MS);
	expect(tones).toHaveLength(6);
	timesUp.release(second);
	expect(timesUp.ringing).toBe(false);
	expect(vibrate).toHaveBeenLastCalledWith(0);
	vi.advanceTimersByTime(LOOP_MS * 2);
	expect(tones).toHaveLength(6);
});

test('dismiss stops everything and tells each timer; release does not', async () => {
	fakeAudio();
	const timesUp = await load();
	const released = vi.fn();
	const dismissedA = vi.fn();
	const dismissedB = vi.fn();
	timesUp.release(timesUp.ring({ title: 'x', ondismiss: released }));
	expect(released).not.toHaveBeenCalled();
	timesUp.ring({ title: 'a', ondismiss: dismissedA });
	timesUp.ring({ title: 'b', ondismiss: dismissedB });
	timesUp.dismiss();
	expect(timesUp.ringing).toBe(false);
	expect(dismissedA).toHaveBeenCalledOnce();
	expect(dismissedB).toHaveBeenCalledOnce();
});

test('the saved alarm sound rings, then the next one takes its place', async () => {
	const { players } = fakeMedia();
	const sounds = (await import('#lib/components/timesup/alarmSounds.svelte.js')).alarmSounds;
	const list = [
		{ id: 'a', name: 'a', data: 'data:a' },
		{ id: 'b', name: 'b', data: 'data:b' }
	];
	await sounds.load({ load: () => Promise.resolve(list), save: () => Promise.resolve() });
	const timesUp = await load();
	timesUp.ring({ title: 'x' });
	expect(players()[0]?.src).toBe('data:a');
	expect(localStorage.getItem('ff.asound')).toBe('data:b');
	timesUp.dismiss();
});

test('setFlash and setVolume are saved (JSON), the volume kept within 5–100', async () => {
	const timesUp = await load();
	timesUp.setFlash(true);
	timesUp.setVolume(3);
	expect(localStorage.getItem('ff.flash')).toBe('true');
	expect(timesUp.volume).toBe(5);
	expect(localStorage.getItem('ff.avol')).toBe('5');
});

test('a new volume is heard at once while it rings', async () => {
	const { players } = fakeMedia();
	localStorage.setItem('ff.asound', 'data:a');
	const timesUp = await load();
	timesUp.ring({ title: 'x' });
	const player = players()[0];
	timesUp.setVolume(50);
	expect(player?.volume).toBeCloseTo(0.5);
	timesUp.dismiss();
});

test('test plays for a few seconds, and a second press stops it', async () => {
	const tones = fakeAudio();
	const timesUp = await load();
	timesUp.test();
	expect(timesUp.testing).toBe(true);
	expect(tones).toHaveLength(3);
	vi.advanceTimersByTime(TEST_MS);
	expect(timesUp.testing).toBe(false);
	timesUp.test();
	timesUp.test();
	expect(timesUp.testing).toBe(false);
	expect(timesUp.ringing).toBe(false);
});

test('a timer that is done while testing takes over the sound and is not cut off', async () => {
	fakeAudio();
	const timesUp = await load();
	timesUp.test();
	timesUp.ring({ title: 'x' });
	expect(timesUp.testing).toBe(false);
	vi.advanceTimersByTime(TEST_MS);
	expect(timesUp.ringing).toBe(true);
	timesUp.dismiss();
});
