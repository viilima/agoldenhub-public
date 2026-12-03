// The history (`agoldenfinder:hist`, the released app's key and shape): the last pictures looked up, newest first, each
// with the biggest copy found. Checked item by item: one that isn't a search is dropped.
import { asNumber, asString, isRecord } from '@agoldenhub/types';

export const HISTORY_KEY = 'agoldenfinder:hist';
/** how many searches are kept */
export const HISTORY_MAX = 25;

export interface BestFound {
	url: string;
	w: number;
	h: number;
	host: string;
	/** the page it sits on ('' when none) */
	page: string;
}

export interface HistoryEntry {
	/** when the search ended (ms): also the entry's id */
	at: number;
	/** a small picture of what was looked up (a data: URL, '' when none) */
	thumb: string;
	w: number;
	h: number;
	/** how many copies were found */
	n: number;
	best: BestFound | null;
}

const WEB = /^https?:\/\//;

const positive = (v: unknown): number => {
	const n = asNumber(v, 0);
	return Number.isFinite(n) && n > 0 ? n : 0;
};

function parseBest(v: unknown): BestFound | null {
	if (!isRecord(v)) return null;
	const url = asString(v.url);
	if (!WEB.test(url)) return null;
	// the page is opened too: only a web address
	const page = asString(v.page);
	return {
		url,
		w: positive(v.w),
		h: positive(v.h),
		host: asString(v.host),
		page: WEB.test(page) ? page : ''
	};
}

function parseEntry(v: unknown): HistoryEntry | null {
	if (!isRecord(v)) return null;
	const at = positive(v.at);
	if (!at) return null;
	const thumb = asString(v.thumb);
	return {
		at,
		// only a picture the app made itself
		thumb: thumb.startsWith('data:image/') ? thumb : '',
		w: positive(v.w),
		h: positive(v.h),
		n: Math.floor(positive(v.n)),
		best: parseBest(v.best)
	};
}

export function parseHistory(raw: unknown): HistoryEntry[] {
	if (!Array.isArray(raw)) return [];
	const seen = new Set<number>();
	return raw
		.flatMap((v) => {
			const e = parseEntry(v);
			// each search once (its time is its id)
			if (!e || seen.has(e.at)) return [];
			seen.add(e.at);
			return [e];
		})
		.slice(0, HISTORY_MAX);
}
