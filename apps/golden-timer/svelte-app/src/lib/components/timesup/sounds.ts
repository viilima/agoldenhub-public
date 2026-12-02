// What time's up sounds and feels like, and the limits of the alarm sound settings. Data only.

export interface Tone {
	/** Hz */
	readonly freq: number;
	readonly seconds: number;
	/** seconds after the start of the pattern */
	readonly at: number;
	readonly wave: OscillatorType;
	/** loudness at full alarm volume, 0–1 */
	readonly level: number;
}

/** the built-in alarm: two short beeps and a higher one, repeated every LOOP_MS */
export const BEEPS = [
	{ freq: 880, seconds: 0.18, at: 0, wave: 'square', level: 0.15 },
	{ freq: 880, seconds: 0.18, at: 0.25, wave: 'square', level: 0.15 },
	{ freq: 1175, seconds: 0.3, at: 0.5, wave: 'square', level: 0.15 }
] as const satisfies readonly Tone[];

/** the click when a timer starts ("fuse lit"); not scaled by the alarm volume */
export const LIT_TONE = {
	freq: 440,
	seconds: 0.08,
	at: 0,
	wave: 'triangle',
	level: 0.12
} as const satisfies Tone;

/** how often the beeps (and the buzz) repeat while it rings */
export const LOOP_MS = 1100;
/** the phone's buzz, each time the beeps repeat */
export const VIBRATE_PATTERN = [180, 70, 180, 70, 300] as const;

/** alarm volume in percent: the slider's range and step, and what it is before anyone moves it */
export const VOLUME_MIN = 5;
export const VOLUME_MAX = 100;
export const VOLUME_STEP = 5;
export const VOLUME_DEFAULT = 100;

/** the alarm sounds you can add: how many, and how big each file may be */
export const MAX_SOUNDS = 10;
export const MAX_SOUND_BYTES = 3 * 1024 * 1024;
/** how long "Test" rings */
export const TEST_MS = 6000;
