// The loop that becomes the file. A few minutes of loopable noise are made once and turned into bytes once; the host
// then writes that block again and again until the file is as long as asked. Each MP3 frame of the block stands on
// the noise under it, which repeats exactly, so every repeat (and the end of the file back to its start) joins with no
// gap. The encoder and the progress callback come in as arguments.
import type { SoundParams } from '#lib/components/sound/data.js';
import { type Random, render } from '#lib/engine/render.js';
import { mp3Loop, mp3Plan, pcm16, wavHeader, wavPlan } from './model.js';
import { FRAME, MP3_TAIL_FRAMES, MP3_WARM_FRAMES, SAMPLE_RATE } from './presets.js';

/** what an MP3 encoder must do (lamejs's Mp3Encoder) */
export interface Mp3Encoder {
	encodeBuffer(left: Int16Array, right: Int16Array): ArrayLike<number> & { length: number };
}

/** told what is happening (a phase and how far, 0…1); awaited, so the caller can give the page a moment or stop */
export type Step = (phase: 'noise' | 'mp3' | 'pack', fraction: number) => Promise<void> | void;

export interface Made {
	/** written once before the loops (the WAV header) */
	readonly head: Uint8Array | null;
	readonly block: Uint8Array;
	readonly loops: number;
	readonly seconds: number;
}

export async function buildMp3(
	p: SoundParams,
	frames: number,
	encoder: Mp3Encoder,
	rnd: Random,
	step: Step
): Promise<Made> {
	const plan = mp3Plan(frames);
	const pcm = await render(p, plan.samples, SAMPLE_RATE, rnd, (f) => step('noise', f));
	const [left, right] = pcm;
	const l = new Int16Array(FRAME);
	const r = new Int16Array(FRAME);
	const chunks: Uint8Array[] = [];
	let bytes = 0;
	const all = MP3_WARM_FRAMES + plan.frames + MP3_TAIL_FRAMES;
	// starts a little before the seam, so the encoder has settled when the loop begins
	let at = plan.samples - MP3_WARM_FRAMES * FRAME;
	for (let f = 0; f < all; f++) {
		for (let i = 0; i < FRAME; i++) {
			const k = (at + i) % plan.samples;
			l[i] = (left[k] ?? 0) * 32767;
			r[i] = (right[k] ?? 0) * 32767;
		}
		at = (at + FRAME) % plan.samples;
		const out = encoder.encodeBuffer(l, r);
		if (out.length) {
			chunks.push(Uint8Array.from(out, (v) => v & 0xff));
			bytes += out.length;
		}
		if (f % 64 === 0) await step('mp3', f / all);
	}
	const buf = new Uint8Array(bytes);
	let put = 0;
	for (const chunk of chunks) {
		buf.set(chunk, put);
		put += chunk.length;
	}
	const block = mp3Loop(buf, plan.frames);
	// no seamless loop point found: its own code, so the line says something went wrong, not that the encoder failed
	if (!block) throw new Error('loop');
	return {
		head: null,
		block,
		loops: plan.loops,
		seconds: (plan.loops * plan.frames * FRAME) / SAMPLE_RATE
	};
}

export async function buildWav(
	p: SoundParams,
	frames: number,
	rnd: Random,
	step: Step
): Promise<Made> {
	const plan = wavPlan(frames);
	const [left, right] = await render(p, plan.samples, SAMPLE_RATE, rnd, (f) => step('noise', f));
	await step('pack', 0);
	const block = pcm16(left, right);
	return {
		head: wavHeader(block.length * plan.loops),
		block,
		loops: plan.loops,
		seconds: (plan.loops * plan.samples) / SAMPLE_RATE
	};
}
