import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { DEFAULTS } from '#lib/components/sound/presets.js';
import type { AudioContextLike, AudioNodeLike, GainLike } from '#lib/engine/preview.js';

/** a stand-in for the audio system: records the starts and the volumes asked for */
function fakeAudio() {
	const levels: number[] = [];
	const started: number[] = [];
	const node = (): AudioNodeLike => ({ connect: (to) => to, disconnect: () => undefined });
	const gain = (): GainLike => ({
		...node(),
		gain: {
			value: 1,
			cancelScheduledValues: () => undefined,
			setTargetAtTime: (v: number) => levels.push(v)
		}
	});
	const ctx: AudioContextLike = {
		sampleRate: 800,
		currentTime: 0,
		destination: node(),
		createGain: gain,
		createAnalyser: () => ({ ...node(), fftSize: 0, getFloatTimeDomainData: () => undefined }),
		createBuffer: () => ({ copyToChannel: () => undefined }),
		createBufferSource: () => ({
			...node(),
			buffer: null,
			loop: false,
			start: () => started.push(1),
			stop: () => undefined
		}),
		resume: () => Promise.resolve(),
		suspend: () => Promise.resolve()
	};
	return { ctx, levels, started };
}

/** a fresh page whose preview plays through `make` (default: a fake audio system) */
const load = async (saved: Record<string, unknown> = {}) => {
	localStorage.setItem('agn.s', JSON.stringify(saved));
	const state = await import('#lib/state/index.js');
	state.loadSaved();
	const listenModule = await import('#lib/components/listen/index.js');
	const { Preview } = await import('#lib/engine/preview.js');
	const audio = fakeAudio();
	listenModule.listen.preview = new Preview(() => audio.ctx);
	return { ...state, ...listenModule, audio };
};

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
	vi.useFakeTimers();
});
afterEach(() => {
	vi.useRealTimers();
});

test('nothing plays at first', async () => {
	const { listen } = await load();
	expect(listen.playing).toBe(false);
});

test('play plays what is heard, at the preview volume squared', async () => {
	const { listen, play } = await load({ vol: 50, safeBass: true });
	const spy = vi.spyOn(listen.preview, 'play');
	const playing = play();
	expect(listen.playing).toBe(true);
	await vi.runAllTimersAsync();
	await playing;
	// "Keep the bass safe" with no speakers: the low cut heard is 40 Hz
	expect(spy).toHaveBeenCalledWith({ ...DEFAULTS, low: 40 }, 0.25);
	expect(listen.preview.playing).toBe(true);
});

test('play on a device with no audio goes back to Listen', async () => {
	const { listen, play } = await load();
	const { Preview } = await import('#lib/engine/preview.js');
	listen.preview = new Preview(() => {
		throw new Error('no audio here');
	});
	await play();
	expect(listen.playing).toBe(false);
	expect(listen.preview.playing).toBe(false);
});

test('play refused by the audio system goes back to Listen', async () => {
	const { listen, play } = await load();
	vi.spyOn(listen.preview, 'play').mockRejectedValue(new Error('NotAllowedError'));
	await play();
	expect(listen.playing).toBe(false);
});

test('stop stops the preview and fades it out', async () => {
	const { listen, play, stop, audio } = await load();
	const playing = play();
	await vi.runAllTimersAsync();
	await playing;
	stop();
	expect(listen.playing).toBe(false);
	expect(listen.preview.playing).toBe(false);
	expect(audio.levels.at(-1)).toBe(0);
});

test('toggle plays, then stops', async () => {
	const { listen, toggle } = await load();
	const playing = toggle();
	await vi.runAllTimersAsync();
	await playing;
	expect(listen.playing).toBe(true);
	await toggle();
	expect(listen.playing).toBe(false);
});

test('soundChanged hands the preview what is heard now', async () => {
	const { listen, sound, soundChanged } = await load();
	const spy = vi.spyOn(listen.preview, 'changed');
	sound.set({ tilt: 0 });
	soundChanged();
	expect(spy).toHaveBeenCalledWith({ ...DEFAULTS, tilt: 0 });
});

test('a sound change while playing makes a new loop', async () => {
	const { sound, play, soundChanged, audio } = await load();
	const playing = play();
	await vi.runAllTimersAsync();
	await playing;
	sound.set({ tilt: 0 });
	soundChanged();
	await vi.runAllTimersAsync();
	expect(audio.started).toHaveLength(2);
});

test('setVolume keeps the volume, whole and between 0 and 100, and the preview follows', async () => {
	const { listen, prefs, setVolume } = await load();
	const spy = vi.spyOn(listen.preview, 'volume');
	setVolume(49.6);
	expect(prefs.volume).toBe(50);
	expect(spy).toHaveBeenLastCalledWith(0.25);
	setVolume(150);
	expect(prefs.volume).toBe(100);
	expect(spy).toHaveBeenLastCalledWith(1);
	setVolume(-5);
	expect(prefs.volume).toBe(0);
	expect(spy).toHaveBeenLastCalledWith(0);
});

test('the volume moves the sound while it plays', async () => {
	const { play, setVolume, audio } = await load({ vol: 100 });
	const playing = play();
	await vi.runAllTimersAsync();
	await playing;
	setVolume(50);
	expect(audio.levels.at(-1)).toBe(0.25);
});
