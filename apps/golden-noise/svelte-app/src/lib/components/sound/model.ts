// What the sound's buttons work out: names, Grey, Randomize, Nudge, Reset, locks. Pure: the current settings, the
// locks and the random numbers come in; new settings come out.
import type { Random } from '#lib/engine/render.js';
import {
	ALL_SLIDERS,
	COLORS,
	type ColorId,
	DEFAULTS,
	GRAINS,
	GREY,
	LOG_STEPS,
	type NumberKey,
	type ParamKey,
	RANDOM_KEYS,
	type SliderDef,
	type SoundParams,
	type Steep
} from './presets.js';

export type Locks = Readonly<Partial<Record<ParamKey, boolean>>>;

const greyKeys = Object.keys(GREY) as readonly (keyof typeof GREY)[];

export const isGrey = (p: SoundParams): boolean => greyKeys.every((key) => p[key] === GREY[key]);

/** The named colour these settings are, or null between colours. */
export function colorOf(p: SoundParams): ColorId | null {
	if (isGrey(p)) return 'grey';
	return COLORS.find((color) => color.tilt === p.tilt)?.id ?? null;
}

const PLAIN_KEYS = [
	'grain',
	'low',
	'high',
	'steep',
	'bass',
	'mid',
	'treble',
	'width',
	'space',
	'warmth',
	'bits',
	'hold'
] as const satisfies readonly ParamKey[];

/** The sound's name: a named colour with nothing else changed, else 'custom'. */
export function soundName(p: SoundParams): ColorId | 'custom' {
	const color = colorOf(p);
	const grey = color === 'grey';
	const plain = PLAIN_KEYS.every((key) => p[key] === DEFAULTS[key] || (grey && key in GREY));
	return color && plain ? color : 'custom';
}

/** The settings a colour button sets: Grey's shaping, or the tilt (leaving Grey takes its shaping off). */
export function colorChange(p: SoundParams, id: ColorId): Partial<SoundParams> {
	if (id === 'grey') return { ...GREY };
	const tilt = COLORS.find((color) => color.id === id)?.tilt ?? DEFAULTS.tilt;
	return isGrey(p) ? { tilt, bass: 0, mid: 0, treble: 0 } : { tilt };
}

/** The lowest high cut, as a multiple of the low cut: closer and the two cuts eat the whole sound. */
const MIN_BAND = 4;
const NEW_BAND = 8;

/**
 * Applies `next` to `p` except where a setting is locked (the colour lock also keeps Grey's shaping), then `fix` (the
 * speakers' safe range, when asked), then keeps the high cut well above the low cut.
 */
export function applyFree(
	p: SoundParams,
	next: Partial<SoundParams>,
	locks: Locks,
	fix: (p: SoundParams) => Partial<SoundParams> = () => ({})
): SoundParams {
	const out: SoundParams = { ...p };
	const keepGrey = locks.tilt === true && isGrey(p);
	for (const [key, value] of Object.entries(next) as [ParamKey, SoundParams[ParamKey]][]) {
		if (locks[key] || (keepGrey && key in GREY)) continue;
		Object.assign(out, { [key]: value });
	}
	for (const [key, value] of Object.entries(fix(out)) as [ParamKey, SoundParams[ParamKey]][])
		if (!locks[key]) Object.assign(out, { [key]: value });
	if (out.high < out.low * MIN_BAND) {
		if (!locks.high) out.high = Math.min(20000, out.low * NEW_BAND);
		else if (!locks.low) out.low = Math.max(10, Math.round(out.high / NEW_BAND));
	}
	return out;
}

/** Reset: every setting Randomize can change, back to its default. */
export const resetValues = (): Partial<SoundParams> =>
	Object.fromEntries(RANDOM_KEYS.map((key) => [key, DEFAULTS[key]]));

const sliderOf = (key: ParamKey): SliderDef | undefined => ALL_SLIDERS.find((s) => s.key === key);

/** Where a value sits on its slider (log sliders: 0…1000). */
export function toPosition(def: SliderDef, value: number): number {
	return def.log
		? Math.round((LOG_STEPS * Math.log(value / def.min)) / Math.log(def.max / def.min))
		: value;
}

/** The value at a place on its slider (log sliders give whole units). */
export function fromPosition(def: SliderDef, position: number): number {
	return def.log
		? Math.round(def.min * Math.pow(def.max / def.min, position / LOG_STEPS))
		: position;
}

const roundTo = (value: number, step: number): number =>
	step ? +(Math.round(value / step) * step).toFixed(2) : +value.toFixed(2);

/** the slider's range in positions */
const span = (def: SliderDef): [number, number] => (def.log ? [0, LOG_STEPS] : [def.min, def.max]);

const NUDGE_SKIP = 0.6;
const NUDGE_RARE = 0.1;

/**
 * Nudge: small steps from where the sound is. Each free slider (the colour too) has a good chance to move a few % of
 * its range (measured the way the slider moves, so Hz settings move by the same feel low and high); texture and
 * steepness rarely change. Something always moves unless everything is locked: then null.
 */
export function nudge(p: SoundParams, locks: Locks, rnd: Random): Partial<SoundParams> | null {
	const next: Partial<SoundParams> = {};
	const sign = (): number => (rnd() < 0.5 ? -1 : 1);
	for (const key of RANDOM_KEYS) {
		if (locks[key]) continue;
		const def = sliderOf(key);
		if (def) {
			if (rnd() > NUDGE_SKIP) continue;
			const [lo, hi] = span(def);
			const position = toPosition(def, p[def.key]);
			const moved = Math.max(
				lo,
				Math.min(hi, position + sign() * (hi - lo) * (0.03 + rnd() * 0.07))
			);
			const value = roundTo(fromPosition(def, moved), def.log ? 0 : def.step);
			if (value !== p[def.key]) next[def.key] = value;
		} else if (key === 'grain') {
			if (rnd() < NUDGE_RARE) next.grain = GRAINS[Math.floor(rnd() * GRAINS.length)] ?? 'smooth';
		} else if (rnd() < NUDGE_RARE) {
			next.steep = Math.max(0, Math.min(2, p.steep + sign())) as Steep;
		}
	}
	if (Object.keys(next).length) return next;
	// nothing moved by chance: the first free slider takes a 5 % step towards its middle
	for (const key of RANDOM_KEYS) {
		const def = sliderOf(key);
		if (locks[key] || !def) continue;
		const [lo, hi] = span(def);
		const position = toPosition(def, p[def.key]);
		const towards = position > (lo + hi) / 2 ? -1 : 1;
		const value = roundTo(
			fromPosition(def, position + (hi - lo) * 0.05 * towards),
			def.log ? 0 : def.step || 1
		);
		return { [def.key]: value } satisfies Partial<Record<NumberKey, number>>;
	}
	return null;
}

/** Randomize: a whole new combination (length, file type and loudness stay as they are). */
export function randomize(rnd: Random): Partial<SoundParams> {
	const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)] as T;
	const logBetween = (lo: number, hi: number): number => Math.round(lo * Math.pow(hi / lo, rnd()));
	const sometimes = <T>(chance: number, make: () => T, otherwise: T): T =>
		rnd() < chance ? make() : otherwise;
	const half = (lo: number, hi: number): number => Math.round((lo + rnd() * (hi - lo)) * 2) / 2;
	return {
		tilt: half(-9, 4),
		grain: pick(['smooth', 'smooth', 'smooth', 'flat', 'velvet', 'crackle'] as const),
		density: logBetween(300, 15000),
		low: sometimes(0.5, () => logBetween(20, 300), 10),
		high: sometimes(0.6, () => logBetween(500, 16000), 20000),
		steep: pick([0, 1, 1, 2] as const),
		bass: sometimes(0.6, () => half(-9, 9), 0),
		mid: sometimes(0.6, () => half(-10, 10), 0),
		midF: logBetween(200, 5000),
		midQ: Math.round((0.5 + rnd() * 2.5) * 10) / 10,
		treble: sometimes(0.6, () => half(-10, 8), 0),
		width: sometimes(0.8, () => Math.round(60 + rnd() * 40), Math.round(rnd() * 60)),
		space: sometimes(0.45, () => Math.round(10 + rnd() * 55), 0),
		warmth: sometimes(0.45, () => Math.round(10 + rnd() * 70), 0),
		bits: sometimes(0.2, () => Math.round(5 + rnd() * 7), 16),
		hold: sometimes(0.15, () => Math.round(2 + rnd() * 6), 1)
	};
}
