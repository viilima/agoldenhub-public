// What's safe for a pair of speakers, worked out here from their specs (never made up by the AI), and keeping the
// sound inside it. Pure.
import { LOW_OFF, type SoundParams } from '#lib/components/sound/presets.js';
import {
	HIGH_REPORTED_BELOW,
	LOW_BIGGEST,
	LOW_BY_WOOFER,
	LOW_MAX,
	LOW_MIN,
	LOW_UNKNOWN,
	type LimitedKey,
	BIG_WOOFER,
	SAFE,
	SAFE_BASS_LOW,
	SMALL_LOW,
	SMALL_WOOFER
} from './presets.js';
import type { Speaker } from './saved.js';

/** where the low-cut advice comes from */
export type LowFrom =
	| { readonly kind: 'spec' }
	| { readonly kind: 'woofer'; readonly inches: number }
	| { readonly kind: 'typical' };

export interface Limits {
	/** low cut at least, Hz */
	readonly low: number;
	readonly lowFrom: LowFrom;
	/** steepness at least, while the low cut is on */
	readonly steep: number;
	/** colour, bass, treble, warmth and loudness at most */
	readonly tilt: number;
	readonly bass: number;
	readonly treble: number;
	readonly warmth: number;
	readonly level: number;
	/** the highest note it plays, when it says one below 19.5 kHz (advice only) */
	readonly high: number | null;
}

const lowByWoofer = (inches: number): number =>
	LOW_BY_WOOFER.find(([under]) => inches < under)?.[1] ?? LOW_BIGGEST;

export function limitsOf(speaker: Speaker): Limits {
	const woofer = speaker.woofer_in;
	const bySize = woofer ? lowByWoofer(woofer) : null;
	const low = Math.round(
		Math.max(LOW_MIN, Math.min(LOW_MAX, speaker.low_hz || bySize || LOW_UNKNOWN))
	);
	const small = woofer ? woofer < SMALL_WOOFER : low >= SMALL_LOW;
	const lowFrom: LowFrom = speaker.low_hz
		? { kind: 'spec' }
		: woofer && bySize
			? { kind: 'woofer', inches: woofer }
			: { kind: 'typical' };
	return {
		low,
		lowFrom,
		steep: SAFE.steep,
		tilt: SAFE.tilt,
		bass: small ? SAFE.bassSmall : woofer && woofer >= BIG_WOOFER ? SAFE.bassBig : SAFE.bassMedium,
		treble: SAFE.treble,
		warmth: SAFE.warmth,
		level: SAFE.level,
		high:
			speaker.high_hz && speaker.high_hz < HIGH_REPORTED_BELOW ? Math.round(speaker.high_hz) : null
	};
}

/** the settings outside the safe range, each with the value that brings it inside */
export function outside(p: SoundParams, limits: Limits): Partial<Pick<SoundParams, LimitedKey>> {
	const fix: Partial<Pick<SoundParams, LimitedKey>> = {};
	if (p.low < limits.low) fix.low = limits.low;
	if ((fix.low ?? p.low) > LOW_OFF && p.steep < limits.steep) fix.steep = SAFE.steep;
	if (p.tilt > limits.tilt) fix.tilt = limits.tilt;
	if (p.bass > limits.bass) fix.bass = limits.bass;
	if (p.treble > limits.treble) fix.treble = limits.treble;
	if (p.warmth > limits.warmth) fix.warmth = limits.warmth;
	if (p.level > limits.level) fix.level = limits.level;
	return fix;
}

/**
 * The settings held at the safe line: those outside it whose hold is on, brought back (and the high cut kept well above
 * a raised low cut). Null when nothing had to move.
 */
export function held(
	p: SoundParams,
	limits: Limits,
	holds: Readonly<Record<LimitedKey, boolean>>
): SoundParams | null {
	const fix = outside(p, limits);
	const out: SoundParams = { ...p };
	let moved = false;
	for (const [key, value] of Object.entries(fix) as [LimitedKey, number][]) {
		if (!holds[key]) continue;
		Object.assign(out, { [key]: value });
		moved = true;
	}
	if (!moved) return null;
	if (out.high < out.low * 4) out.high = Math.min(20000, out.low * 8);
	return out;
}

/**
 * What is heard and written: the settings, with the deepest bass cut while no speakers are in use and "Keep the bass
 * safe" is on. The low cut setting itself isn't changed.
 */
export function heard(p: SoundParams, safeBass: boolean, speakersInUse: boolean): SoundParams {
	return safeBass && !speakersInUse && p.low < SAFE_BASS_LOW ? { ...p, low: SAFE_BASS_LOW } : p;
}

/** a steady-noise wattage to stay around for hours: a quarter of each speaker's rating */
export function sustainedWatts(speaker: Speaker): number | null {
	if (!speaker.rms_w) return null;
	return Math.max(1, Math.round((speaker.rms_each || speaker.rms_w / 2) / 4));
}
