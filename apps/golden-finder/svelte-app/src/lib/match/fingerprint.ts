// Picture fingerprints and how two pictures relate: pure math on grey grids, no canvas (that is canvas.ts).
import {
	EDIT_SHAPE,
	HASH_COLS,
	HASH_ROWS,
	HASH_WORDS,
	LUMA,
	NO_MATCH,
	REFINE_BELOW,
	REFINE_MIN_SIZE,
	REFINE_PASSES,
	REFINE_PLACE_STEP,
	REFINE_SIZE_STEP,
	MIN_WINDOW_PX,
	SAME_SHAPE,
	T_CROP,
	T_EDIT,
	T_SAME,
	WHOLE_WINDOW,
	WINDOW_SIZES,
	WINDOW_STEPS,
	type MatchKind
} from './data.js';

/** RGBA pixels, as `getImageData` gives them. */
export interface Pixels {
	readonly width: number;
	readonly height: number;
	readonly data: Uint8ClampedArray;
}

/** A small grey copy as a summed-area table: `sat[(y + 1) * (w + 1) + x + 1]` is the sum of every grey value above
 *  and left of (x, y), inclusive, so any window is averaged with four reads. */
export interface Mini {
	readonly w: number;
	readonly h: number;
	readonly sat: Float64Array;
}

/** 256 bits in eight 32-bit words. */
export type Hash = Uint32Array;

/** The picture being looked up: its mini with the fingerprint of it and of its mirror image. */
export interface Fingerprint extends Mini {
	readonly hash: Hash;
	readonly flip: Hash;
}

/** A window of a mini, in mini pixels (fractions allowed). */
export interface Area {
	readonly x: number;
	readonly y: number;
	readonly w: number;
	readonly h: number;
}

/** The best crop window found: its distance, its size (share of the widest window of that shape) and its place
 *  (share of the free room, 0 = left/top, 1 = right/bottom). */
export interface WindowMatch {
	readonly d: number;
	readonly s: number;
	readonly fx: number;
	readonly fy: number;
}

/** How a candidate relates to the input; `part` is the window size for the crop kinds. */
export interface Relation {
	readonly kind: MatchKind;
	readonly d: number;
	readonly part?: number;
}

const at = (a: ArrayLike<number>, i: number): number => a[i] ?? 0;

/** Grey summed table of RGBA pixels; see-through pixels are laid over white. */
export function miniFrom(pixels: Pixels): Mini {
	const { width: w, height: h, data: d } = pixels;
	const sat = new Float64Array((w + 1) * (h + 1));
	for (let y = 0; y < h; y++) {
		let row = 0;
		for (let x = 0; x < w; x++) {
			const i = (y * w + x) * 4;
			const a = at(d, i + 3) / 255;
			row +=
				(at(d, i) * LUMA.r + at(d, i + 1) * LUMA.g + at(d, i + 2) * LUMA.b) * a + 255 * (1 - a);
			sat[(y + 1) * (w + 1) + x + 1] = at(sat, y * (w + 1) + x + 1) + row;
		}
	}
	return { w, h, sat };
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** Fingerprint of a window of a mini (the whole mini by default): 16 x 16 "is this cell darker than the one to its
 *  right" answers. `flip` reads the cells right to left: the fingerprint of the mirror image. */
export function hashOf(m: Mini, area?: Area, flip = false): Hash {
	const { x: x0, y: y0, w: ww, h: hh } = area ?? { x: 0, y: 0, w: m.w, h: m.h };
	const W1 = m.w + 1;
	const cells = new Float64Array((HASH_COLS + 1) * HASH_ROWS);
	const cw = ww / (HASH_COLS + 1);
	const ch = hh / HASH_ROWS;
	for (let r = 0; r < HASH_ROWS; r++) {
		for (let c = 0; c <= HASH_COLS; c++) {
			const cc = flip ? HASH_COLS - c : c;
			const xa = clamp(Math.floor(x0 + cc * cw), 0, m.w - 1);
			const xb = Math.max(xa + 1, Math.min(m.w, Math.ceil(x0 + (cc + 1) * cw)));
			const ya = clamp(Math.floor(y0 + r * ch), 0, m.h - 1);
			const yb = Math.max(ya + 1, Math.min(m.h, Math.ceil(y0 + (r + 1) * ch)));
			const sum =
				at(m.sat, yb * W1 + xb) -
				at(m.sat, ya * W1 + xb) -
				at(m.sat, yb * W1 + xa) +
				at(m.sat, ya * W1 + xa);
			cells[r * (HASH_COLS + 1) + c] = sum / ((xb - xa) * (yb - ya));
		}
	}
	const out = new Uint32Array(HASH_WORDS);
	for (let r = 0; r < HASH_ROWS; r++) {
		for (let c = 0; c < HASH_COLS; c++) {
			const i = r * (HASH_COLS + 1) + c;
			if (at(cells, i) < at(cells, i + 1)) {
				const b = r * HASH_COLS + c;
				out[b >> 5] = (at(out, b >> 5) | (1 << (b & 31))) >>> 0;
			}
		}
	}
	return out;
}

/** The mini with its fingerprint and its mirror image's, as the input of a search keeps them. */
export function fingerprintOf(m: Mini): Fingerprint {
	return { ...m, hash: hashOf(m), flip: hashOf(m, undefined, true) };
}

/** Number of bits two fingerprints differ in (0 to 256). */
export function hamming(a: Hash, b: Hash): number {
	let n = 0;
	for (let i = 0; i < HASH_WORDS; i++) {
		let v = (at(a, i) ^ at(b, i)) >>> 0;
		v -= (v >>> 1) & 0x55555555;
		v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
		n += (Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24) & 0xff;
	}
	return n;
}

/** The window of `big` with shape `ar` (width / height) whose fingerprint is closest to `h`: a coarse sweep of sizes
 *  and places, then finer passes around the best one. `d` is NO_MATCH when `big` has no window big enough. */
export function findWindow(big: Mini, ar: number, h: Hash): WindowMatch {
	const fullW = Math.min(big.w, big.h * ar);
	let best: WindowMatch = { d: NO_MATCH, s: 1, fx: 0, fy: 0 };
	const tryAt = (s: number, fx: number, fy: number): void => {
		const ww = fullW * s;
		const hh = ww / ar;
		if (ww < MIN_WINDOW_PX || hh < MIN_WINDOW_PX) return;
		const area = { x: (big.w - ww) * fx, y: (big.h - hh) * fy, w: ww, h: hh };
		const d = hamming(h, hashOf(big, area));
		if (d < best.d) best = { d, s, fx, fy };
	};
	for (const s of WINDOW_SIZES) {
		for (let i = 0; i <= WINDOW_STEPS; i++) {
			for (let j = 0; j <= WINDOW_STEPS; j++) tryAt(s, i / WINDOW_STEPS, j / WINDOW_STEPS);
		}
	}
	let step = REFINE_PLACE_STEP;
	let ss = REFINE_SIZE_STEP;
	for (let pass = 0; pass < REFINE_PASSES && best.d < REFINE_BELOW; pass++) {
		const b = best;
		for (const ds of [-ss, 0, ss]) {
			for (const dx of [-step, 0, step]) {
				for (const dy of [-step, 0, step]) {
					const s = b.s + ds;
					const fx = b.fx + dx;
					const fy = b.fy + dy;
					if (s > REFINE_MIN_SIZE && s <= 1 && fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1) {
						tryAt(s, fx, fy);
					}
				}
			}
		}
		step /= 2;
		ss /= 2;
	}
	return best;
}

/** How candidate `c` relates to the input `a`, or null when it is not the same picture. Crops and edits are only
 *  looked for when `loose` (the "loose matching" setting) is on. */
export function relate(a: Fingerprint, c: Mini, loose: boolean): Relation | null {
	const arA = a.w / a.h;
	const arC = c.w / c.h;
	const shapeGap = Math.abs(arA - arC) / arA;
	const close = shapeGap < SAME_SHAPE;
	const hc = hashOf(c);
	const d0 = hamming(a.hash, hc);
	if (close && d0 <= T_SAME) return { kind: 'same', d: d0 };
	const d1 = hamming(a.flip, hc);
	if (close && d1 <= T_SAME) return { kind: 'mirror', d: d1 };
	if (!loose) return null;
	const wide = findWindow(c, arA, a.hash); // the input is a part of this one
	if (wide.d <= T_CROP && (wide.s < WHOLE_WINDOW || !close)) {
		return { kind: 'wider', d: wide.d, part: wide.s };
	}
	const part = findWindow(a, arC, hc); // this one is a part of the input
	if (part.d <= T_CROP && (part.s < WHOLE_WINDOW || !close)) {
		return { kind: 'part', d: part.d, part: part.s };
	}
	const d = Math.min(d0, wide.d, part.d);
	if (shapeGap < EDIT_SHAPE && d <= T_EDIT) return { kind: 'edited', d };
	return null;
}
