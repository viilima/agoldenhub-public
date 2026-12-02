// The file: lengths, types, and the numbers that make a long file out of a short loop. Data only.

export const FORMATS = ['mp3-128', 'mp3-192', 'wav'] as const;
export type Format = (typeof FORMATS)[number];

export interface FormatInfo {
	readonly ext: 'mp3' | 'wav';
	readonly mime: string;
	/** kilobits per second, for the size estimate (and the MP3 encoder) */
	readonly kbps: number;
}

export const FORMAT_INFO: Readonly<Record<Format, FormatInfo>> = {
	'mp3-128': { ext: 'mp3', mime: 'audio/mpeg', kbps: 128 },
	'mp3-192': { ext: 'mp3', mime: 'audio/mpeg', kbps: 192 },
	wav: { ext: 'wav', mime: 'audio/wav', kbps: 1411.2 }
};

/** the length buttons, hours */
export const LENGTHS = [1, 8, 10, 12, 24] as const;
export const MIN_HOURS = 0.1;
export const MAX_HOURS = 48;
export const DEFAULT_HOURS = 12;
export const DEFAULT_FORMAT: Format = 'mp3-128';

/** the file's sample rate */
export const SAMPLE_RATE = 44100;
/** samples in one MP3 frame (MPEG-1 Layer III); the WAV's length is counted in the same pieces */
export const FRAME = 1152;
/** the shortest file, in frames (about a second) */
export const MIN_FRAMES = 40;
/** how long the MP3's loop is, about (seconds) */
export const MP3_LOOP_SECONDS = 300;
/** how long the WAV's loop is, about (seconds) */
export const WAV_LOOP_SECONDS = 120;
/** frames encoded before the loop so the encoder has settled at the seam */
export const MP3_WARM_FRAMES = 40;
/** frames encoded after it, so the last frames of the loop are complete */
export const MP3_TAIL_FRAMES = 8;
/** where the search for the loop's first self-contained frame starts */
export const MP3_FIRST_SEARCH = 20;

/** a WAV file's size field is 32 bits: above this it can't be written (nor kept on a FAT32 USB key) */
export const WAV_MAX_BYTES = 4e9 - 1e6;
export const WAV_HEADER_BYTES = 44;
