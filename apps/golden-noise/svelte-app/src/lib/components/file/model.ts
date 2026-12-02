// The numbers behind a long seamless file, and the bytes that don't need the encoder: lengths and sizes, how many
// times the loop is written, the WAV header, the 16-bit samples, and where the MP3's loop can start. Pure.
import {
	FORMAT_INFO,
	type Format,
	FRAME,
	MIN_FRAMES,
	MP3_FIRST_SEARCH,
	MP3_LOOP_SECONDS,
	SAMPLE_RATE,
	WAV_HEADER_BYTES,
	WAV_LOOP_SECONDS,
	WAV_MAX_BYTES
} from './presets.js';

/** the file's length in MP3 frames (never under MIN_FRAMES) */
export const totalFrames = (hours: number): number =>
	Math.max(MIN_FRAMES, Math.round((hours * 3600 * SAMPLE_RATE) / FRAME));

/** about how big the file will be, bytes */
export const sizeOf = (hours: number, format: Format): number =>
	(hours * 3600 * FORMAT_INFO[format].kbps * 1000) / 8;

/** a WAV this long can't be written */
export const tooBig = (hours: number, format: Format): boolean =>
	format === 'wav' && sizeOf(hours, format) > WAV_MAX_BYTES;

/** the longest WAV, hours, to one decimal (rounded down) */
export const maxWavHours = (): number =>
	Math.floor(WAV_MAX_BYTES / ((FORMAT_INFO.wav.kbps * 1000) / 8) / 360) / 10;

/** 12 h, 1.5 h, 30 min */
export const hoursText = (hours: number): string =>
	hours >= 1 || hours === 0 ? `${+hours.toFixed(2)} h` : `${Math.round(hours * 60)} min`;

/** 820 MB, 1.23 GB */
export const bytesText = (bytes: number): string =>
	bytes >= 1e9 ? `${(bytes / 1e9).toFixed(2)} GB` : `${Math.max(1, Math.round(bytes / 1e6))} MB`;

/** The file's name: the colour's name, or for a custom sound its code. "Brown noise 12h.mp3" */
export const fileName = (name: string, hours: number, format: Format): string =>
	`${name} noise ${hoursText(hours).replace(' ', '')}.${FORMAT_INFO[format].ext}`;

export interface LoopPlan {
	/** samples per ear in the loop */
	readonly samples: number;
	/** how many times the loop is written */
	readonly loops: number;
}

/** MP3: a loop of whole frames, about five minutes, repeated. */
export function mp3Plan(frames: number): LoopPlan & { readonly frames: number } {
	const loops = Math.max(1, Math.round(frames / ((MP3_LOOP_SECONDS * SAMPLE_RATE) / FRAME)));
	const loopFrames = Math.max(MIN_FRAMES, Math.round(frames / loops));
	return { loops, frames: loopFrames, samples: loopFrames * FRAME };
}

/** WAV: a loop of about two minutes, repeated. */
export function wavPlan(frames: number): LoopPlan {
	const want = frames * FRAME;
	const loops = Math.max(1, Math.round(want / (WAV_LOOP_SECONDS * SAMPLE_RATE)));
	return { loops, samples: Math.round(want / loops) };
}

/** The 44-byte header of a 16-bit stereo PCM WAV holding `dataBytes` of samples. */
export function wavHeader(dataBytes: number, sampleRate = SAMPLE_RATE): Uint8Array {
	const head = new Uint8Array(WAV_HEADER_BYTES);
	const view = new DataView(head.buffer);
	const tag = (at: number, text: string): void => {
		for (let i = 0; i < 4; i++) head[at + i] = text.charCodeAt(i);
	};
	tag(0, 'RIFF');
	view.setUint32(4, 36 + dataBytes, true);
	tag(8, 'WAVE');
	tag(12, 'fmt ');
	view.setUint32(16, 16, true); // fmt chunk size
	view.setUint16(20, 1, true); // PCM
	view.setUint16(22, 2, true); // stereo
	view.setUint32(24, sampleRate, true);
	view.setUint32(28, sampleRate * 4, true); // bytes per second
	view.setUint16(32, 4, true); // bytes per frame
	view.setUint16(34, 16, true); // bits per sample
	tag(36, 'data');
	view.setUint32(40, dataBytes, true);
	return head;
}

/** −1…1 samples as 16-bit little-endian, left and right interleaved */
export function pcm16(left: Float32Array, right: Float32Array): Uint8Array {
	const bytes = new Uint8Array(left.length * 4);
	const view = new DataView(bytes.buffer);
	for (let i = 0; i < left.length; i++) {
		view.setInt16(i * 4, (left[i] ?? 0) * 32767, true);
		view.setInt16(i * 4 + 2, (right[i] ?? 0) * 32767, true);
	}
	return bytes;
}

/** MPEG-1 Layer III bitrates by their 4-bit index, kbit/s */
const BITRATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];

export interface Mp3Frames {
	/** where each frame starts, then where the last one ends */
	readonly starts: number[];
	/** each frame's main_data_begin: how many bytes of it sit in earlier frames (0: it stands on its own) */
	readonly lean: number[];
}

/** Finds the frames of an MPEG-1 Layer III stream at 44.1 kHz. */
export function mp3Frames(buf: Uint8Array, sampleRate = SAMPLE_RATE): Mp3Frames {
	const starts: number[] = [];
	const lean: number[] = [];
	let at = 0;
	while (at + 6 <= buf.length) {
		const b1 = buf[at + 1] ?? 0;
		const b2 = buf[at + 2] ?? 0;
		if (buf[at] !== 0xff || (b1 & 0xe0) !== 0xe0) {
			at++;
			continue;
		}
		const length = Math.floor((144000 * (BITRATES[b2 >> 4] ?? 0)) / sampleRate) + ((b2 >> 1) & 1);
		if (length < 24) {
			at++;
			continue;
		}
		// the side info starts after the header and, when the protection bit is 0, a 2-byte CRC
		const side = at + 4 + (b1 & 1 ? 0 : 2);
		starts.push(at);
		lean.push(((buf[side] ?? 0) << 1) | ((buf[side + 1] ?? 0) >> 7));
		at += length;
	}
	starts.push(at);
	return { starts, lean };
}

/**
 * The loop: `count` frames in a row whose first one stands on its own (borrows nothing from the frame before it), so
 * the run can follow itself, and the end of the file can follow its start, with no gap. Null when there is none.
 */
export function mp3Loop(buf: Uint8Array, count: number): Uint8Array | null {
	const { starts, lean } = mp3Frames(buf);
	const frames = starts.length - 1;
	let first = MP3_FIRST_SEARCH;
	while (first < frames - count && lean[first] !== 0) first++;
	if (first + count > frames || lean[first] !== 0) return null;
	return buf.subarray(starts[first], starts[first + count]);
}
