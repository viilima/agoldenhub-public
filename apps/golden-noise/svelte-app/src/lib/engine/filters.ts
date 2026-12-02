// The filters that shape the noise: first-order shelves for the colour, biquads (RBJ cookbook) for the cuts and the
// bass / middle / treble. Coefficients are [b0, b1, b2, a1, a2], already divided by a0. Pure functions.
import { HIGH_OFF, LOW_OFF, type SoundParams } from '#lib/components/sound/presets.js';

export type Coefficients = readonly [number, number, number, number, number];

/** no filter is set closer than this to half the sample rate */
const NYQUIST_MARGIN = 0.45;
const BUTTERWORTH_Q = Math.SQRT1_2;
const BASS_HZ = 120;
const TREBLE_HZ = 6000;

/** pre-warped angular frequency for the bilinear transform */
const warp = (f: number, sr: number): number =>
	2 * sr * Math.tan((Math.PI * Math.min(f, sr * NYQUIST_MARGIN)) / sr);

/** First-order shelf: gain `gainDb` above `fc`, 0 dB below. */
export function shelf1(fc: number, gainDb: number, sr: number): Coefficients {
	const g = Math.pow(10, gainDb / 20);
	const wp = warp(fc * Math.sqrt(g), sr);
	const wz = warp(fc / Math.sqrt(g), sr);
	const k = 2 * sr;
	const a0 = k / wp + 1;
	return [(k / wz + 1) / a0, (1 - k / wz) / a0, 0, (1 - k / wp) / a0, 0];
}

export type BiquadType = 'lp' | 'hp' | 'peak' | 'lowshelf' | 'highshelf';

/** A biquad from the RBJ audio EQ cookbook. */
export function biquad(
	type: BiquadType,
	f: number,
	sr: number,
	q: number,
	gainDb = 0
): Coefficients {
	const a = Math.pow(10, gainDb / 40);
	const w = (2 * Math.PI * Math.min(f, sr * NYQUIST_MARGIN)) / sr;
	const cs = Math.cos(w);
	const sn = Math.sin(w);
	const alpha = sn / (2 * q);
	let b0: number, b1: number, b2: number, a0: number, a1: number, a2: number;
	if (type === 'lp') {
		b0 = (1 - cs) / 2;
		b1 = 1 - cs;
		b2 = b0;
		a0 = 1 + alpha;
		a1 = -2 * cs;
		a2 = 1 - alpha;
	} else if (type === 'hp') {
		b0 = (1 + cs) / 2;
		b1 = -(1 + cs);
		b2 = b0;
		a0 = 1 + alpha;
		a1 = -2 * cs;
		a2 = 1 - alpha;
	} else if (type === 'peak') {
		b0 = 1 + alpha * a;
		b1 = -2 * cs;
		b2 = 1 - alpha * a;
		a0 = 1 + alpha / a;
		a1 = -2 * cs;
		a2 = 1 - alpha / a;
	} else {
		// shelves use a fixed slope (the Q of a Butterworth), whatever q says
		const sq = 2 * Math.sqrt(a) * (sn / (2 * BUTTERWORTH_Q));
		if (type === 'lowshelf') {
			b0 = a * (a + 1 - (a - 1) * cs + sq);
			b1 = 2 * a * (a - 1 - (a + 1) * cs);
			b2 = a * (a + 1 - (a - 1) * cs - sq);
			a0 = a + 1 + (a - 1) * cs + sq;
			a1 = -2 * (a - 1 + (a + 1) * cs);
			a2 = a + 1 + (a - 1) * cs - sq;
		} else {
			b0 = a * (a + 1 + (a - 1) * cs + sq);
			b1 = -2 * a * (a - 1 + (a + 1) * cs);
			b2 = a * (a + 1 + (a - 1) * cs - sq);
			a0 = a + 1 - (a - 1) * cs + sq;
			a1 = 2 * (a - 1 - (a + 1) * cs);
			a2 = a + 1 - (a - 1) * cs - sq;
		}
	}
	return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}

/** Every filter the settings ask for, in the order they run. */
export function filterChain(p: SoundParams, sr: number): Coefficients[] {
	const chain: Coefficients[] = [];
	// the colour: a shelf per octave from 20 Hz, each tilting the sound by p.tilt dB
	if (p.tilt) for (let f = 20; f < 20000; f *= 2) chain.push(shelf1(f * Math.SQRT2, p.tilt, sr));
	for (let pass = 0; pass <= p.steep; pass++) {
		if (p.low > LOW_OFF) chain.push(biquad('hp', p.low, sr, BUTTERWORTH_Q));
		if (p.high < HIGH_OFF) chain.push(biquad('lp', p.high, sr, BUTTERWORTH_Q));
	}
	if (p.bass) chain.push(biquad('lowshelf', BASS_HZ, sr, BUTTERWORTH_Q, p.bass));
	if (p.mid) chain.push(biquad('peak', p.midF, sr, p.midQ, p.mid));
	if (p.treble) chain.push(biquad('highshelf', TREBLE_HZ, sr, BUTTERWORTH_Q, p.treble));
	return chain;
}
