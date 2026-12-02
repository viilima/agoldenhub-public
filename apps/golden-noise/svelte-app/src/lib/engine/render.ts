// The noise itself. Every setting shapes the sound the same way all the way through: nothing rises, falls or wobbles
// over time. The same code makes what you hear in the app and what goes in the file, so the file sounds like the
// preview. Pure: the random numbers and the progress callback come in as arguments.
import type { SoundParams } from '#lib/components/sound/presets.js';
import { type Coefficients, filterChain } from './filters.js';

/** Two ears of samples, −1…1 (backed by a plain ArrayBuffer, as Web Audio wants). */
export type Stereo = [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>];

/** A random number in [0, 1). */
export type Random = () => number;
/** Told how far along it is (0…0.8 while rendering); awaited, so the caller can give the page a moment or stop. */
export type Tick = (fraction: number) => Promise<void> | void;

/** xorshift32: fast, good enough for noise, and the same sequence for the same seed. */
export function xorshift(seed: number): Random {
	let s = (0x9e3779b9 ^ seed) | 0 || 1;
	return () => {
		s ^= s << 13;
		s ^= s >>> 17;
		s ^= s << 5;
		return (s >>> 0) / 4294967296;
	};
}

/** how often (in samples) the work stops to report progress */
const TICK_EVERY = 0x3ffff;
const GAUSS_SCALE = 0.35;
/** RMS the sound is brought to before warmth and lo-fi, which depend on how loud it is */
const PRE_RMS = 0.25;
/** reference rate of the room's delay lengths (Freeverb's) */
const ROOM_RATE = 44100;
const COMBS = [1116, 1188, 1277, 1356];
const ALLPASSES = [556, 441];
/** the right ear's room is this many samples larger, so the two ears differ */
const ROOM_SPREAD = 23;

/** Raw noise, one sample per call. */
export function source(p: SoundParams, sr: number, rnd: Random): () => number {
	if (p.grain === 'flat') return () => rnd() * 2 - 1;
	if (p.grain === 'velvet' || p.grain === 'crackle') {
		const chance = Math.min(1, p.density / sr);
		const crackle = p.grain === 'crackle';
		const k = 1 / Math.sqrt(Math.max(chance, 1e-4));
		return () => {
			if (rnd() >= chance) return 0;
			const sign = rnd() < 0.5 ? -1 : 1;
			return sign * k * (crackle ? Math.pow(rnd(), 3) * 2.5 : 0.5);
		};
	}
	// smooth: bell-shaped (Gaussian, Box–Muller), the most natural hiss
	let spare: number | null = null;
	return () => {
		if (spare !== null) {
			const value = spare;
			spare = null;
			return value;
		}
		const u = Math.max(rnd(), 1e-12);
		const r = Math.sqrt(-2 * Math.log(u)) * GAUSS_SCALE;
		const a = 2 * Math.PI * rnd();
		spare = r * Math.sin(a);
		return r * Math.cos(a);
	};
}

function filterSample(x: number, chain: readonly Coefficients[], states: Float64Array[]): number {
	for (let f = 0; f < chain.length; f++) {
		const [b0, b1, b2, a1, a2] = chain[f] as Coefficients;
		const s = states[f] as Float64Array;
		const y =
			b0 * x +
			b1 * (s[0] as number) +
			b2 * (s[1] as number) -
			a1 * (s[2] as number) -
			a2 * (s[3] as number);
		s[1] = s[0] as number;
		s[0] = x;
		s[3] = s[2] as number;
		s[2] = y;
		x = y;
	}
	return x;
}

/** A small room around the sound: fixed echoes (four combs, two all-passes), no movement. */
async function addRoom(
	ear: Float32Array,
	space: number,
	sr: number,
	offset: number,
	tick: Tick
): Promise<void> {
	const mix = space / 100;
	const size = 0.6 + 0.4 * mix;
	const feedback = 0.7 + 0.12 * mix;
	const combs = COMBS.map((d) => ({
		b: new Float32Array(Math.round(((d + offset) * size * sr) / ROOM_RATE)),
		i: 0
	}));
	const passes = ALLPASSES.map((d) => ({
		b: new Float32Array(Math.round(((d + offset) * sr) / ROOM_RATE)),
		i: 0
	}));
	for (let i = 0; i < ear.length; i++) {
		const x = ear[i] as number;
		let y = 0;
		for (const comb of combs) {
			const old = comb.b[comb.i] as number;
			comb.b[comb.i] = x + old * feedback;
			comb.i = (comb.i + 1) % comb.b.length;
			y += old;
		}
		y *= 0.25;
		for (const pass of passes) {
			const old = pass.b[pass.i] as number;
			pass.b[pass.i] = y + old * 0.5;
			pass.i = (pass.i + 1) % pass.b.length;
			y = old - y * 0.5;
		}
		ear[i] = x * (1 - 0.6 * mix) + y * mix;
		if ((i & TICK_EVERY) === 0) await tick(0.6 + (0.15 * i) / ear.length);
	}
}

/**
 * A stretch of noise, `n` samples per ear, that can play round and round: its end is blended into its start, so the
 * loop has no gap or click. Its peak is `p.level` % of full scale.
 */
export async function render(
	p: SoundParams,
	n: number,
	sr: number,
	rnd: Random,
	tick: Tick = () => undefined
): Promise<Stereo> {
	const overlap = Math.min(sr, n >> 1);
	const total = n + overlap;
	const chain = filterChain(p, sr);
	const left = new Float32Array(total);
	const right = new Float32Array(total);

	// two independent noises, shaped the same way; a second of warm-up first so the filters have settled
	for (const [c, ear] of [left, right].entries()) {
		const next = source(p, sr, rnd);
		const states = chain.map(() => new Float64Array(4));
		for (let i = -sr; i < total; i++) {
			const x = filterSample(next(), chain, states);
			if (i >= 0) ear[i] = x;
			if ((i & TICK_EVERY) === 0) await tick((0.6 * (c + Math.max(0, i) / total)) / 2);
		}
	}

	// stereo width: 0 = the same noise in both ears, 100 = completely separate
	const w = p.width / 100;
	if (w < 1) {
		const cr = Math.cos((w * Math.PI) / 2);
		const sr2 = Math.sin((w * Math.PI) / 2);
		for (let i = 0; i < total; i++)
			right[i] = cr * (left[i] as number) + sr2 * (right[i] as number);
	}

	if (p.space > 0) {
		await addRoom(left, p.space, sr, 0, tick);
		await addRoom(right, p.space, sr, ROOM_SPREAD, tick);
	}

	// even the loudness out before the parts that depend on it
	let sum = 0;
	for (let i = 0; i < total; i += 7) sum += (left[i] as number) ** 2 + (right[i] as number) ** 2;
	const rms = Math.sqrt(sum / ((2 * total) / 7)) || 1;
	const pre = PRE_RMS / rms;
	const drive = 1 + 9 * (p.warmth / 100);
	const driveNorm = Math.tanh(drive * 0.9);
	const steps = Math.pow(2, p.bits - 1);
	const hold = Math.max(1, Math.trunc(p.hold));
	for (const ear of [left, right]) {
		let held = 0;
		for (let i = 0; i < total; i++) {
			let x = (ear[i] as number) * pre;
			if (p.warmth > 0) x = (Math.tanh(drive * x) / driveNorm) * 0.9; // warmth: soft rounding of the peaks
			if (hold > 1) {
				if (i % hold === 0) held = x; // lo-fi: fewer samples per second
				x = held;
			}
			if (p.bits < 16) x = Math.round(x * steps) / steps; // lo-fi: fewer steps per sample
			ear[i] = x;
		}
	}
	await tick(0.8);

	// the loop: the stretch past the end fades into the start
	const out: Stereo = [new Float32Array(n), new Float32Array(n)];
	let peak = 0;
	for (const [c, ear] of [left, right].entries()) {
		const o = out[c] as Float32Array;
		o.set(ear.subarray(0, n));
		for (let i = 0; i < overlap; i++) {
			const a = ((i / overlap) * Math.PI) / 2;
			o[i] = (ear[i] as number) * Math.sin(a) + (ear[n + i] as number) * Math.cos(a);
		}
		for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(o[i] as number));
	}
	// as loud as asked, never distorted
	const k = peak > 0 ? p.level / 100 / peak : 1;
	for (const o of out) for (let i = 0; i < n; i++) o[i] = (o[i] as number) * k;
	return out;
}
