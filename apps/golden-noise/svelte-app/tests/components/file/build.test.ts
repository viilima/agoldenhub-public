import { Mp3Encoder } from '@breezystack/lamejs';
import { expect, test } from 'vitest';
import { buildMp3, buildWav } from '#lib/components/file/build.js';
import { mp3Frames, mp3Plan, wavPlan } from '#lib/components/file/model.js';
import { FRAME, MIN_FRAMES, SAMPLE_RATE } from '#lib/components/file/presets.js';
import { DEFAULTS } from '#lib/components/sound/presets.js';
import { xorshift } from '#lib/engine/render.js';

test('the MP3 block from the real encoder is whole frames, starting on one that borrows nothing', async () => {
	const phases = new Set<string>();
	const made = await buildMp3(
		DEFAULTS,
		MIN_FRAMES,
		new Mp3Encoder(2, SAMPLE_RATE, 128),
		xorshift(1),
		(phase) => {
			phases.add(phase);
		}
	);
	const plan = mp3Plan(MIN_FRAMES);
	const frames = mp3Frames(made.block);
	expect(frames.starts).toHaveLength(plan.frames + 1);
	expect(frames.starts.at(-1)).toBe(made.block.length);
	expect(frames.lean[0]).toBe(0);
	expect(made.head).toBeNull();
	expect(made.loops).toBe(1);
	expect(made.seconds).toBeCloseTo((MIN_FRAMES * FRAME) / SAMPLE_RATE);
	expect([...phases]).toEqual(['noise', 'mp3']);
}, 30_000);

test('a WAV is a header for the whole length and a block of 16-bit stereo samples', async () => {
	const made = await buildWav(DEFAULTS, MIN_FRAMES, xorshift(2), () => undefined);
	const plan = wavPlan(MIN_FRAMES);
	expect(made.block).toHaveLength(plan.samples * 4);
	expect(made.head && new DataView(made.head.buffer).getUint32(40, true)).toBe(
		made.block.length * made.loops
	);
	expect(made.seconds).toBeCloseTo((plan.loops * plan.samples) / SAMPLE_RATE);
});

test('an encoder whose output has no self-contained frame fails with "loop" (not the encoder failing: "mp3")', async () => {
	const junk = { encodeBuffer: () => new Uint8Array(10) };
	await expect(buildMp3(DEFAULTS, MIN_FRAMES, junk, xorshift(3), () => undefined)).rejects.toThrow(
		'loop'
	);
});
