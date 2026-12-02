// The sound's settings as data: what each one is, its range and default, the named colours. No logic here.

export const GRAINS = ['smooth', 'flat', 'velvet', 'crackle'] as const;
export type Grain = (typeof GRAINS)[number];

/** Filter steepness: 0 gentle, 1 steep, 2 very steep (that many extra filter passes). */
export const STEEPS = [0, 1, 2] as const;
export type Steep = (typeof STEEPS)[number];

/** Every setting of one sound. The same values make the preview and the file. */
export interface SoundParams {
	/** colour, dB per octave (brown −6, pink −3, white 0) */
	tilt: number;
	grain: Grain;
	/** clicks per second (velvet and crackle) */
	density: number;
	/** low cut, Hz (15 or less: off) */
	low: number;
	/** high cut, Hz (19 500 or more: off) */
	high: number;
	steep: Steep;
	/** dB at 120 Hz */
	bass: number;
	/** dB at midF */
	mid: number;
	midF: number;
	midQ: number;
	/** dB above 6 kHz */
	treble: number;
	/** 0 mono … 100 fully separate ears */
	width: number;
	/** 0 off … 100: a small room */
	space: number;
	/** 0 off … 100: soft rounding of the peaks */
	warmth: number;
	/** lo-fi: steps per sample, 16 = full */
	bits: number;
	/** lo-fi: each sample held this many times, 1 = full */
	hold: number;
	/** peak loudness in the file, % */
	level: number;
}

export type ParamKey = keyof SoundParams;
export type NumberKey = Exclude<ParamKey, 'grain' | 'steep'>;

export const DEFAULTS: Readonly<SoundParams> = {
	tilt: -6,
	grain: 'smooth',
	density: 2000,
	low: 20,
	high: 20000,
	steep: 1,
	bass: 0,
	mid: 0,
	midF: 1000,
	midQ: 1,
	treble: 0,
	width: 100,
	space: 0,
	warmth: 0,
	bits: 16,
	hold: 1,
	level: 89
};

/** The named colours, darkest first. Grey is pink evened out the way ears hear it. */
export const COLORS = [
	{ id: 'deep', tilt: -9 },
	{ id: 'brown', tilt: -6 },
	{ id: 'pink', tilt: -3 },
	{ id: 'grey', tilt: null },
	{ id: 'white', tilt: 0 },
	{ id: 'blue', tilt: 3 },
	{ id: 'violet', tilt: 6 }
] as const satisfies readonly { id: string; tilt: number | null }[];
export type ColorId = (typeof COLORS)[number]['id'];

/** What Grey sets: pink with a lift in the bass and treble and a dip where ears are most sensitive. */
export const GREY = {
	tilt: -3,
	bass: 6,
	mid: -4,
	midF: 3000,
	midQ: 0.8,
	treble: 3
} as const satisfies Partial<Record<NumberKey, number>>;

/** Below this the low cut is off. */
export const LOW_OFF = 15;
/** At or above this the high cut is off. */
export const HIGH_OFF = 19500;

/** How a slider moves: straight (min…max in steps) or on a log scale (0…1000 positions). */
export interface SliderDef {
	readonly key: NumberKey;
	readonly min: number;
	readonly max: number;
	/** 0 with log: positions, rounded to whole units */
	readonly step: number;
	readonly log: boolean;
}

/** Positions of a log slider. */
export const LOG_STEPS = 1000;

const slider = (
	key: NumberKey,
	min: number,
	max: number,
	step: number,
	log = false
): SliderDef => ({
	key,
	min,
	max,
	step,
	log
});

/** The sliders, by the card they sit in. */
export const SLIDERS = {
	sound: [slider('tilt', -10, 6, 0.5)],
	density: [slider('density', 50, 20000, 0, true)],
	shape: [
		slider('low', 10, 2000, 0, true),
		slider('high', 150, 20000, 0, true),
		slider('bass', -18, 18, 0.5),
		slider('mid', -18, 18, 0.5),
		slider('midF', 150, 8000, 0, true),
		slider('midQ', 0.3, 6, 0.1),
		slider('treble', -18, 18, 0.5)
	],
	character: [
		slider('width', 0, 100, 1),
		slider('space', 0, 100, 1),
		slider('warmth', 0, 100, 1),
		slider('bits', 3, 16, 1),
		slider('hold', 1, 24, 1),
		slider('level', 20, 100, 1)
	]
} as const satisfies Record<string, readonly SliderDef[]>;

export const ALL_SLIDERS: readonly SliderDef[] = Object.values(SLIDERS).flat();

/** What Randomize, Nudge and Reset change (never the loudness in the file). */
export const RANDOM_KEYS = [
	'tilt',
	'grain',
	'density',
	'low',
	'high',
	'steep',
	'bass',
	'mid',
	'midF',
	'midQ',
	'treble',
	'width',
	'space',
	'warmth',
	'bits',
	'hold'
] as const satisfies readonly ParamKey[];

/** The two settings of the first version (three colours and a Tone slider) that `p` replaced. */
export const FIRST_VERSION_TILTS = [-6, -3, 0] as const;
