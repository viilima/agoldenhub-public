// The only part of matching that needs the DOM: decoding, shrinking and reading pixels. Kept thin; the math is in
// fingerprint.ts and enlarged.ts (jsdom has no canvas, so nothing here is unit-tested).
import {
	HALVE_BELOW,
	HALVE_MARGIN,
	MINI_LONG_SIDE,
	OBJECT_URL_LIFE_MS,
	THUMB_LONG_SIDE,
	THUMB_QUALITY
} from './data.js';
import { luminance, meanLoss, pieceOf, verdictOf, type Enlarged } from './enlarged.js';
import { miniFrom, type Mini } from './fingerprint.js';

/** A decoded picture. */
export type Picture = ImageBitmap | HTMLImageElement;
type Source = Picture | HTMLCanvasElement;

/** Decodes a picture file; rejects when it is not one this browser can open. */
export async function decode(blob: Blob): Promise<Picture> {
	try {
		return await createImageBitmap(blob);
	} catch {
		const url = URL.createObjectURL(blob);
		try {
			return await new Promise<HTMLImageElement>((resolve, reject) => {
				const im = new Image();
				im.onload = () => {
					resolve(im);
				};
				im.onerror = () => {
					reject(new Error('not a picture'));
				};
				im.src = url;
			});
		} finally {
			setTimeout(() => {
				URL.revokeObjectURL(url);
			}, OBJECT_URL_LIFE_MS);
		}
	}
}

/** Width and height of a decoded picture. */
export function dimsOf(im: Source): { w: number; h: number } {
	if (im instanceof HTMLImageElement) {
		return { w: im.naturalWidth || im.width, h: im.naturalHeight || im.height };
	}
	return { w: im.width, h: im.height };
}

/** Frees a decoded picture's memory when the browser allows it. */
export function release(im: Picture): void {
	if (im instanceof ImageBitmap) im.close();
}

function context(c: HTMLCanvasElement): CanvasRenderingContext2D {
	const g = c.getContext('2d', { willReadFrequently: true });
	if (!g) throw new Error('no 2d canvas');
	g.imageSmoothingQuality = 'high';
	return g;
}

function canvas(w: number, h: number): HTMLCanvasElement {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	return c;
}

/** A copy whose long side is at most `long`. Big pictures halve in steps first, so fine patterns don't turn to noise. */
export function shrink(im: Source, long: number): HTMLCanvasElement {
	const { w, h } = dimsOf(im);
	const k = Math.min(1, long / Math.max(w, h));
	const c = canvas(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
	const g = context(c);
	let cur: Source = im;
	if (k < HALVE_BELOW) {
		let cw = w;
		let ch = h;
		while (cw * 0.5 > c.width * HALVE_MARGIN) {
			cw = Math.round(cw / 2);
			ch = Math.round(ch / 2);
			const t = canvas(cw, ch);
			context(t).drawImage(cur, 0, 0, cw, ch);
			cur = t;
		}
	}
	g.drawImage(cur, 0, 0, c.width, c.height);
	return c;
}

/** The small grey copy every fingerprint is taken from. */
export function miniOf(im: Source): Mini {
	const c = shrink(im, MINI_LONG_SIDE);
	return miniFrom(context(c).getImageData(0, 0, c.width, c.height));
}

/** A JPEG data URL of the picture, long side at most `long`; empty when the canvas refuses. */
export function thumbUrl(im: Source, long = THUMB_LONG_SIDE): string {
	try {
		return shrink(im, long).toDataURL('image/jpeg', THUMB_QUALITY);
	} catch {
		return '';
	}
}

function resample(
	src: Source,
	sx: number,
	sy: number,
	sw: number,
	sh: number,
	size: number
): HTMLCanvasElement {
	const c = canvas(size, size);
	context(c).drawImage(src, sx, sy, sw, sh, 0, 0, size, size);
	return c;
}

const grey = (c: HTMLCanvasElement): Float32Array =>
	luminance(context(c).getImageData(0, 0, c.width, c.height).data);

/** Loss from halving a square canvas and growing it back, and the halved canvas for the next scale. */
function band(c: HTMLCanvasElement): [number, HTMLCanvasElement] {
	const s = c.width;
	const half = resample(c, 0, 0, s, s, s / 2);
	const back = resample(half, 0, 0, s / 2, s / 2, s);
	return [meanLoss(grey(c), grey(back)), half];
}

/** Does this copy look blown up from a smaller one? Null when it is too small to tell or the canvas refuses. */
export function enlarged(im: Source): Enlarged | null {
	try {
		const { w, h } = dimsOf(im);
		const piece = pieceOf(w, h);
		if (!piece) return null;
		const [e1, h1] = band(resample(im, piece.x, piece.y, piece.n, piece.n, piece.n));
		const [e2, h2] = band(h1);
		const [e3] = band(h2);
		return verdictOf(e1, e2, e3);
	} catch {
		return null;
	}
}
