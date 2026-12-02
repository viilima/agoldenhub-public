import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { BEEPS, LOOP_MS, VIBRATE_PATTERN } from '#lib/components/timesup/sounds.js';
import { fakeAudio, fakeMedia, fakeVibrate, removeVibrate } from './fakes.js';

const load = async () => import('#lib/components/timesup/player.js');

beforeEach(() => {
	vi.resetModules();
	vi.useFakeTimers();
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	removeVibrate();
});

test('without Web Audio or a vibrator it stays quiet and throws nothing', async () => {
	const { startAlarm, lit, tone } = await load();
	expect(() => {
		lit();
		tone(BEEPS[0]);
		startAlarm(null, 1).stop();
	}).not.toThrow();
});

test('the beeps: two at 880 Hz and one at 1175 Hz, buzzing, repeated until stopped', async () => {
	const tones = fakeAudio();
	const vibrate = fakeVibrate();
	const { startAlarm } = await load();
	const alarm = startAlarm(null, 1);
	expect(tones.map((each) => each.freq)).toEqual([880, 880, 1175]);
	expect(tones.every((each) => each.type === 'square')).toBe(true);
	expect(vibrate).toHaveBeenCalledWith([...VIBRATE_PATTERN]);
	vi.advanceTimersByTime(LOOP_MS);
	expect(tones).toHaveLength(6);
	alarm.stop();
	expect(vibrate).toHaveBeenLastCalledWith(0);
	vi.advanceTimersByTime(LOOP_MS * 3);
	expect(tones).toHaveLength(6);
});

test('the beeps follow the alarm volume, also when it changes while ringing', async () => {
	const tones = fakeAudio();
	const { startAlarm } = await load();
	const alarm = startAlarm(null, 0.5);
	expect(tones[0]?.level).toBeCloseTo(0.075);
	alarm.setLevel(1);
	vi.advanceTimersByTime(LOOP_MS);
	expect(tones[3]?.level).toBeCloseTo(0.15);
	alarm.stop();
});

test('a sound file loops at the alarm volume instead of the beeps', async () => {
	const tones = fakeAudio();
	const { players, pause } = fakeMedia();
	const { startAlarm } = await load();
	const alarm = startAlarm('data:audio/mpeg;base64,AA', 0.4);
	const player = players()[0];
	expect(player).toBeInstanceOf(HTMLAudioElement);
	expect(player?.loop).toBe(true);
	expect(player?.volume).toBeCloseTo(0.4);
	alarm.setLevel(0.8);
	expect(player?.volume).toBeCloseTo(0.8);
	await vi.advanceTimersByTimeAsync(LOOP_MS);
	expect(tones).toHaveLength(0);
	alarm.stop();
	expect(pause).toHaveBeenCalled();
});

test('a sound file that will not play falls back to the beeps', async () => {
	const tones = fakeAudio();
	fakeMedia(true);
	const { startAlarm } = await load();
	const alarm = startAlarm('data:audio/mpeg;base64,AA', 1);
	await vi.advanceTimersByTimeAsync(0);
	expect(tones.map((each) => each.freq)).toEqual([880, 880, 1175]);
	alarm.stop();
});

test('lit plays one short triangle tone', async () => {
	const tones = fakeAudio();
	const { lit } = await load();
	lit();
	expect(tones).toEqual([expect.objectContaining({ type: 'triangle', freq: 440 })]);
});
