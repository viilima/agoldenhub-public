import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { DEFAULTS } from '#lib/components/sound/presets.js';
import {
	type AudioContextLike,
	type AudioNodeLike,
	gainOf,
	type GainLike,
	Preview
} from '#lib/engine/preview.js';

/** a stand-in for the audio system that records what the preview asks of it */
function fakeAudio() {
	const targets: number[] = [];
	const started: number[] = [];
	const node = (): AudioNodeLike => {
		const self: AudioNodeLike = { connect: (to) => to, disconnect: () => undefined };
		return self;
	};
	const gain = (): GainLike => ({
		...node(),
		gain: {
			value: 1,
			cancelScheduledValues: () => undefined,
			setTargetAtTime: (v: number) => targets.push(v)
		}
	});
	const resume = vi.fn(() => Promise.resolve());
	const suspend = vi.fn(() => Promise.resolve());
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
		resume,
		suspend
	};
	return { ctx, raw: { resume, suspend }, targets, started };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const settle = async () => {
	await vi.runAllTimersAsync();
};

test('nothing is made until play', () => {
	const make = vi.fn(() => fakeAudio().ctx);
	const preview = new Preview(make);
	preview.volume(0.5);
	preview.changed(DEFAULTS);
	expect(make).not.toHaveBeenCalled();
	expect(preview.playing).toBe(false);
});

test('play makes a loop, starts it and fades up to the volume', async () => {
	const audio = fakeAudio();
	const preview = new Preview(() => audio.ctx);
	const playing = preview.play(DEFAULTS, 0.25);
	await settle();
	await playing;
	expect(preview.playing).toBe(true);
	expect(audio.raw.resume).toHaveBeenCalled();
	expect(audio.started).toHaveLength(1);
	expect(audio.targets).toContain(0.25);
});

test('a change while playing makes one new loop after the burst', async () => {
	const audio = fakeAudio();
	const preview = new Preview(() => audio.ctx);
	const playing = preview.play(DEFAULTS, 1);
	await settle();
	await playing;
	preview.changed({ ...DEFAULTS, tilt: 0 });
	preview.changed({ ...DEFAULTS, tilt: 3 });
	await settle();
	expect(audio.started).toHaveLength(2);
});

test('stop fades out and puts the audio system to sleep a moment later', async () => {
	const audio = fakeAudio();
	const preview = new Preview(() => audio.ctx);
	const playing = preview.play(DEFAULTS, 1);
	await settle();
	await playing;
	preview.stop();
	expect(preview.playing).toBe(false);
	expect(audio.targets.at(-1)).toBe(0);
	await settle();
	expect(audio.raw.suspend).toHaveBeenCalled();
});

test('stop before the audio system has woken keeps it quiet and makes no loop', async () => {
	const audio = fakeAudio();
	const preview = new Preview(() => audio.ctx);
	const playing = preview.play(DEFAULTS, 1);
	preview.stop();
	await settle();
	await playing;
	expect(audio.targets.at(-1)).toBe(0);
	expect(audio.started).toHaveLength(0);
});

test('a change after stop makes nothing', async () => {
	const audio = fakeAudio();
	const preview = new Preview(() => audio.ctx);
	const playing = preview.play(DEFAULTS, 1);
	await settle();
	await playing;
	preview.stop();
	preview.changed({ ...DEFAULTS, tilt: 0 });
	await settle();
	expect(audio.started).toHaveLength(1);
});

test('the volume slider is squared into a gain', () => {
	expect(gainOf(0)).toBe(0);
	expect(gainOf(50)).toBe(0.25);
	expect(gainOf(100)).toBe(1);
});
