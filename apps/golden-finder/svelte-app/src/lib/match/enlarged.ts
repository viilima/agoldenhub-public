// Was a bigger copy blown up from a small one? A real picture keeps detail at every scale; an enlarged one has almost
// none at its finest scales. Measured on a square piece from the middle: how much is lost by halving it (e1), by
// halving that again (e2) and again (e3). A hint, not proof (sharpened or AI-enlarged copies pass).
// The measuring is pure here; the resampling that feeds it is in canvas.ts.
import { ENLARGED, LUMA, type MatchKind } from './data.js';

/** The square piece from the middle of a w x h picture that gets measured, or null when the picture is too small. */
export interface Piece {
	readonly x: number;
	readonly y: number;
	readonly n: number;
}

/** What the check found: the loss at the finest scale, how fast losses fall, and whether that looks enlarged. */
export interface Enlarged {
	readonly e1: number;
	readonly fall: number;
	readonly soft: boolean;
}

/** The middle piece to measure: up to 512 px, a multiple of 8 so it halves three times evenly. */
export function pieceOf(w: number, h: number): Piece | null {
	const n = Math.min(ENLARGED.piece, w, h) & ~7;
	if (n < ENLARGED.minPiece) return null;
	return { x: (w - n) >> 1, y: (h - n) >> 1, n };
}

/** Grey values of RGBA pixels (alpha ignored). */
export function luminance(data: Uint8ClampedArray): Float32Array {
	const out = new Float32Array(data.length / 4);
	for (let i = 0; i < out.length; i++) {
		out[i] =
			(data[i * 4] ?? 0) * LUMA.r +
			(data[i * 4 + 1] ?? 0) * LUMA.g +
			(data[i * 4 + 2] ?? 0) * LUMA.b;
	}
	return out;
}

/** Mean absolute difference of two grey arrays of the same length: the detail lost by halving and growing back. */
export function meanLoss(before: ArrayLike<number>, after: ArrayLike<number>): number {
	let t = 0;
	for (let i = 0; i < before.length; i++) t += Math.abs((before[i] ?? 0) - (after[i] ?? 0));
	return t / before.length;
}

/** The verdict from the losses at three scales, finest first. */
export function verdictOf(e1: number, e2: number, e3: number): Enlarged {
	const fall = (e1 / Math.max(e2, ENLARGED.floor)) * (e2 / Math.max(e3, ENLARGED.floor));
	return { e1, fall, soft: fall < ENLARGED.softFall && e1 < ENLARGED.softE1 };
}

/** Is a copy `ratio` times wider and taller of this kind worth the enlarged check? */
export function needsEnlargedCheck(kind: MatchKind, ratio: number): boolean {
	return (kind === 'same' || kind === 'mirror') && ratio >= ENLARGED.checkRatio;
}
