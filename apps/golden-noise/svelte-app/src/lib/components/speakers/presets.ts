// My speakers: the rules that turn a speaker's specs into safe limits, and the lookup's settings. Data only.
//   low cut   noise below what the speaker can play makes no sound, only moves the cone (and a ported box lets it
//             flap freely there)
//   colour    white and brighter put most of the power in the tweeter, the part that burns out first
//   bass      a boost at 120 Hz asks more travel of a small woofer than it has
//   treble / warmth / loudness   more steady power for the tweeter, a denser signal, and room so the MP3 never clips

/** the settings a speaker limits, in the order they are listed */
export const LIMITED_KEYS = ['low', 'steep', 'tilt', 'bass', 'treble', 'warmth', 'level'] as const;
export type LimitedKey = (typeof LIMITED_KEYS)[number];

/** lowest note by woofer size: [smaller than (inches), Hz]; bigger than the last: LOW_BIGGEST */
export const LOW_BY_WOOFER: readonly (readonly [number, number])[] = [
	[3, 110],
	[3.6, 90],
	[4.6, 70],
	[5.6, 60],
	[7, 50],
	[9, 40]
];
export const LOW_BIGGEST = 32;
/** with neither a stated lowest note nor a woofer size */
export const LOW_UNKNOWN = 60;
export const LOW_MIN = 20;
export const LOW_MAX = 200;
/** a woofer under this is small (with no size: a lowest note of SMALL_LOW Hz or more) */
export const SMALL_WOOFER = 4.6;
export const SMALL_LOW = 65;
export const BIG_WOOFER = 6.5;

export const SAFE = {
	tilt: -3,
	bassSmall: 3,
	bassMedium: 6,
	bassBig: 9,
	treble: 6,
	warmth: 50,
	level: 90,
	steep: 1
} as const;

/** "Keep the bass safe when no speakers are added": the low cut used, Hz */
export const SAFE_BASS_LOW = 40;

/** the high cut a speaker reports is used only below this */
export const HIGH_REPORTED_BELOW = 19500;

export const MODELS = [
	{ id: 'claude-haiku-5-5', label: 'Haiku 5.5 (cheapest)' },
	{ id: 'claude-sonnet-5-5', label: 'Sonnet 5.5 (more careful)' },
	{ id: 'claude-opus-5-5', label: 'Opus 5.5' }
] as const;
export const DEFAULT_MODEL = 'claude-haiku-5-5';
export const NAME_MAX = 80;
export const NOTES_MAX = 300;
export const SOURCES_MAX = 6;
/** the vault's name for the key (the released app's) */
export const KEY_NAME = 'agn.spkKey';
