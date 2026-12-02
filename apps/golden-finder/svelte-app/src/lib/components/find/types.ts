// The shapes the Find tab's parts pass each other. Types only.
import type { Fingerprint } from '#lib/match/index.js';

/** The picture being looked up, as kept once it was read. */
export interface Input {
	readonly w: number;
	readonly h: number;
	/** its fingerprint (and its mirror image's) */
	readonly fp: Fingerprint;
	/** a JPEG data URL shown on its card (long side 420) */
	readonly thumb: string;
	/** a small JPEG data URL kept in History (long side 110) */
	readonly small: string;
	/** the JPEG (long side 1400) handed to the search engines, base64 without its `data:` start */
	readonly b64: string;
	/** the picture's own address when it came from a link, else '' */
	readonly url: string;
	/** the page it was taken from, else '' */
	readonly page: string;
	/** its file name, else '' */
	readonly name: string;
	/** file size in bytes */
	readonly bytes: number;
}

/** Where a copy was saved, as the desktop app said. */
export interface SavedFile {
	readonly path: string;
	readonly name: string;
}
