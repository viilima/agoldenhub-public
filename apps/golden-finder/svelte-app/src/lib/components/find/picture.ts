// Reading a picture file through the canvas: the one part of the Find tab jsdom can't run. Everything else gets it
// through `pictures.open`, which tests replace with fake pictures.
import {
	decode,
	dimsOf,
	enlarged,
	type Enlarged,
	type Mini,
	miniOf,
	release,
	shrink
} from '#lib/match/index.js';

/** A decoded picture and what the search needs from it. */
export interface Opened {
	readonly w: number;
	readonly h: number;
	/** the small grey copy fingerprints are taken from */
	mini(): Mini;
	/** a JPEG data URL, long side at most `long`; '' when the canvas refuses */
	jpeg(long: number, quality: number): string;
	/** the "blown up from a smaller one" check, null when it can't tell */
	enlarged(): Enlarged | null;
	/** frees its memory; call once done with it */
	release(): void;
}

/** Decodes a picture file; rejects when it is not one this browser can open. */
export async function openWithCanvas(blob: Blob): Promise<Opened> {
	const im = await decode(blob);
	const { w, h } = dimsOf(im);
	return {
		w,
		h,
		mini: () => miniOf(im),
		jpeg: (long, quality) => {
			try {
				return shrink(im, long).toDataURL('image/jpeg', quality);
			} catch {
				return '';
			}
		},
		enlarged: () => enlarged(im),
		release: () => {
			release(im);
		}
	};
}

/** How pictures are opened: the canvas, or a test's fakes. */
export const pictures: { open: (blob: Blob) => Promise<Opened> } = { open: openWithCanvas };
