// Found copies: their shape, their order, the pick, their file name, and the numbers shown about them.
import {
	DEFAULT_EXT,
	GB,
	KB,
	KIND_RANK,
	MB,
	MB_NO_DECIMALS,
	NAME_EXT_MAX,
	NAME_HOST_MAX,
	NAME_PREFIX,
	SOFT_PICK_WIDTH,
	type MatchKind
} from './data.js';

/** One copy of the input found on the web. */
export interface Found {
	readonly url: string;
	readonly w: number;
	readonly h: number;
	readonly bytes: number;
	/** File type without `image/` (`jpg`, `png`…), or '' when unknown. */
	readonly type: string;
	readonly kind: MatchKind;
	/** Fingerprint distance (0 to 256). */
	readonly d: number;
	/** Window size for crops, else 0. */
	readonly part: number;
	/** Where it came from (a search engine's name, "the link you gave"). */
	readonly from: string;
	/** The page it was found on, or ''. */
	readonly page: string;
	readonly host: string;
	/** How many times wider and taller than the input (square root of the pixel ratio). */
	readonly ratio: number;
	/** JPEG data URL of a thumbnail. */
	readonly thumb: string;
	/** The enlarged check (only big copies of the same picture get it). */
	readonly soft?: boolean;
	readonly e1?: number;
	readonly fall?: number;
}

/** Result orders: biggest first, or closest match first. */
export type SortBy = 'size' | 'match';

/** Unit words for sizes, per language (texts.ts holds them). */
export interface SizeUnits {
	readonly b: string;
	readonly kb: string;
	readonly mb: string;
	readonly gb: string;
	readonly mp: string;
	readonly decimal: string;
}

const area = (r: Found): number => r.w * r.h;
const isSame = (r: Found): boolean => KIND_RANK[r.kind] === 0;

/** A sorted copy of the list. By size: the same picture before crops and edits, then biggest, then heaviest file. By
 *  match: by kind, then closest, then biggest. */
export function sorted(list: readonly Found[], by: SortBy): Found[] {
	const out = list.slice();
	if (by === 'match') {
		out.sort((a, b) => KIND_RANK[a.kind] - KIND_RANK[b.kind] || a.d - b.d || area(b) - area(a));
	} else {
		out.sort(
			(a, b) => Number(!isSame(a)) - Number(!isSame(b)) || area(b) - area(a) || b.bytes - a.bytes
		);
	}
	return out;
}

/** The pick: the biggest copy of the same picture that isn't just an enlarged small one. When the biggest looks
 *  enlarged, the biggest real one wins if it is at least SOFT_PICK_WIDTH of its width. */
export function bestOf(list: readonly Found[]): Found | null {
	const same = list.filter(isSame).sort((a, b) => area(b) - area(a) || b.bytes - a.bytes);
	const top = same[0];
	if (!top) return null;
	const real = same.find((r) => !r.soft);
	return top.soft && real && real.w >= top.w * SOFT_PICK_WIDTH ? real : top;
}

/** The file name a copy is saved under: `finder-<w>x<h>-<host>.<ext>`. */
export function fileName(r: Pick<Found, 'w' | 'h' | 'host' | 'type'>): string {
	const ext =
		(r.type || DEFAULT_EXT).replace(/[^a-z0-9]/gi, '').slice(0, NAME_EXT_MAX) || DEFAULT_EXT;
	const host = (r.host || 'web').replace(/[^a-z0-9.-]/gi, '').slice(0, NAME_HOST_MAX);
	return `${NAME_PREFIX}${r.w}x${r.h}-${host}.${ext}`;
}

/** The type of a fetched copy: from its MIME type (`image/jpeg` → `jpg`), else from its address's extension. */
export function typeOf(mime: string, url: string): string {
	return (
		mime.replace('image/', '').replace('jpeg', 'jpg') ||
		(/\.(\w{3,4})(?:$|\?)/.exec(url)?.[1] ?? '')
	);
}

/** The MIME type a copy of this type is saved as. */
export function mimeOf(type: string): string {
	return `image/${type === 'jpg' ? 'jpeg' : type || 'jpeg'}`;
}

/** How many times wider and taller a w x h copy is than the input's inW x inH. */
export function ratioOf(w: number, h: number, inW: number, inH: number): number {
	return Math.sqrt((w * h) / (inW * inH));
}

/** `1920 × 1080`. */
export function fmtPx(w: number, h: number): string {
	return `${w} × ${h}`;
}

const dec = (s: string, units: SizeUnits): string => s.replace('.', units.decimal);

/** Megapixels with two, one or no decimals as the number grows: `0.31 MP`, `2.1 MP`, `24 MP`. */
export function fmtMP(w: number, h: number, units: SizeUnits): string {
	const mp = (w * h) / 1e6;
	const n = mp >= 10 ? mp.toFixed(0) : mp >= 1 ? mp.toFixed(1) : mp.toFixed(2);
	return `${dec(n, units)} ${units.mp}`;
}

/** A file size in B, KB, MB (no decimals from 100 MB) or GB. */
export function fmtSize(n: number, units: SizeUnits): string {
	if (n >= GB) return `${dec((n / GB).toFixed(2), units)} ${units.gb}`;
	if (n >= MB) return `${dec((n / MB).toFixed(n >= MB_NO_DECIMALS ? 0 : 1), units)} ${units.mb}`;
	if (n >= KB) return `${Math.round(n / KB)} ${units.kb}`;
	return `${n || 0} ${units.b}`;
}
