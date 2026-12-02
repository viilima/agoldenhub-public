import { describe, expect, test } from 'vitest';
import {
	bytesText,
	fileName,
	hoursText,
	maxWavHours,
	mp3Frames,
	mp3Loop,
	mp3Plan,
	pcm16,
	sizeOf,
	tooBig,
	totalFrames,
	wavHeader,
	wavPlan
} from '#lib/components/file/model.js';
import { FRAME, MIN_FRAMES, SAMPLE_RATE } from '#lib/components/file/presets.js';

describe('lengths and sizes', () => {
	test('the length in frames, never under the minimum', () => {
		expect(totalFrames(1)).toBe(Math.round((3600 * SAMPLE_RATE) / FRAME));
		expect(totalFrames(0)).toBe(MIN_FRAMES);
	});

	test('the size estimate follows the bit rate', () => {
		expect(sizeOf(1, 'mp3-128')).toBe(57.6e6);
		expect(sizeOf(1, 'wav')).toBeCloseTo(635.04e6);
	});

	test('a WAV over 4 GB is too big; an MP3 never is', () => {
		expect(tooBig(6, 'wav')).toBe(false);
		expect(tooBig(7, 'wav')).toBe(true);
		expect(tooBig(48, 'mp3-192')).toBe(false);
		expect(maxWavHours()).toBe(6.2);
	});

	test('hours read as hours, under an hour as minutes', () => {
		expect(hoursText(12)).toBe('12 h');
		expect(hoursText(1.5)).toBe('1.5 h');
		expect(hoursText(0.5)).toBe('30 min');
	});

	test('bytes read as MB, or GB with two decimals', () => {
		expect(bytesText(820e6)).toBe('820 MB');
		expect(bytesText(1.234e9)).toBe('1.23 GB');
		expect(bytesText(10)).toBe('1 MB');
	});

	test('the file name carries the sound’s name, the length and the type', () => {
		expect(fileName('Brown', 12, 'mp3-128')).toBe('Brown noise 12h.mp3');
		expect(fileName('AGN1-X', 0.5, 'wav')).toBe('AGN1-X noise 30min.wav');
	});
});

describe('loop plans', () => {
	test('the MP3 loop is about five minutes of whole frames, and the loops add up to the length', () => {
		const frames = totalFrames(12);
		const plan = mp3Plan(frames);
		expect(plan.samples).toBe(plan.frames * FRAME);
		expect(plan.samples / SAMPLE_RATE).toBeGreaterThan(250);
		expect(plan.samples / SAMPLE_RATE).toBeLessThan(350);
		expect(Math.abs(plan.loops * plan.frames - frames)).toBeLessThan(plan.loops);
	});

	test('a short MP3 is one loop', () => {
		expect(mp3Plan(MIN_FRAMES)).toEqual({
			loops: 1,
			frames: MIN_FRAMES,
			samples: MIN_FRAMES * FRAME
		});
	});

	test('the WAV loop is about two minutes', () => {
		const plan = wavPlan(totalFrames(1));
		expect(plan.loops).toBe(30);
		expect(plan.samples / SAMPLE_RATE).toBeCloseTo(120, 0);
	});
});

describe('WAV bytes', () => {
	test('the header says RIFF/WAVE, 16-bit stereo PCM at 44.1 kHz, and the data size', () => {
		const head = wavHeader(1000);
		const view = new DataView(head.buffer);
		const text = (at: number) => String.fromCharCode(...head.subarray(at, at + 4));
		expect(head).toHaveLength(44);
		expect([text(0), text(8), text(12), text(36)]).toEqual(['RIFF', 'WAVE', 'fmt ', 'data']);
		expect(view.getUint32(4, true)).toBe(1036);
		expect(view.getUint16(22, true)).toBe(2);
		expect(view.getUint32(24, true)).toBe(44100);
		expect(view.getUint16(34, true)).toBe(16);
		expect(view.getUint32(40, true)).toBe(1000);
	});

	test('samples are interleaved 16-bit little-endian', () => {
		const bytes = pcm16(Float32Array.of(1, 0), Float32Array.of(-1, 0.5));
		const view = new DataView(bytes.buffer);
		expect([
			view.getInt16(0, true),
			view.getInt16(2, true),
			view.getInt16(4, true),
			view.getInt16(6, true)
		]).toEqual([32767, -32767, 0, 16383]);
	});
});

describe('MP3 frames', () => {
	/** a fake 128 kbit/s frame (417 bytes, no CRC) whose main_data_begin is `lean` */
	const frame = (lean: number): number[] => {
		const f = new Array<number>(417).fill(0);
		f[0] = 0xff;
		f[1] = 0xfb;
		f[2] = 0x90;
		f[4] = lean >> 1;
		f[5] = (lean & 1) << 7;
		return f;
	};
	const stream = (leans: number[]): Uint8Array => Uint8Array.from(leans.flatMap(frame));

	test('finds each frame and how much it borrows from the ones before', () => {
		const found = mp3Frames(Uint8Array.from([0, 0, ...frame(0), ...frame(300), ...frame(5)]));
		expect(found.starts).toEqual([2, 419, 836, 1253]);
		expect(found.lean).toEqual([0, 300, 5]);
	});

	test('the loop starts at the first frame from the 20th on that borrows nothing', () => {
		const leans = Array.from({ length: 40 }, (_, i) => (i === 23 ? 0 : 9));
		const loop = mp3Loop(stream(leans), 10);
		expect(loop).toHaveLength(10 * 417);
		expect(loop?.[0]).toBe(0xff);
		expect(mp3Frames(loop ?? new Uint8Array()).lean[0]).toBe(0);
	});

	test('no frame to start on, or too few frames, gives null', () => {
		expect(mp3Loop(stream(Array.from({ length: 40 }, () => 9)), 10)).toBeNull();
		expect(mp3Loop(stream(Array.from({ length: 25 }, () => 0)), 10)).toBeNull();
	});
});
