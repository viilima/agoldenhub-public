// The search's decisions, pure: what each engine is sent, which addresses become jobs and in what order, what an
// engine's chip says, the progress and the status line. No clock, no state, no host.
import { JUNK, looksImage, type PageImage, skipped, upgrades } from '#lib/addresses/index.js';
import type { EngineId } from '#lib/components/options/index.js';
import type { EngineAnswer } from '../answers.js';
import {
	BIG_ADDRESS,
	LOOSE_GROW,
	MIN_COPY_PX,
	MUST_CHECK,
	NOTE_MAX,
	PRI,
	PROGRESS_MAX,
	PROGRESS_MIN,
	QUEUE_SLACK,
	SMALL_ADDRESS,
	SMALLER_SHARE
} from './data.js';
import {
	ENGINES,
	LINK_ENOUGH,
	LINK_WAIT_MS,
	POST_MIME,
	POST_NAME,
	POST_WAIT_MS
} from './engines.js';

/** How far a search looks (one of options' DEPTHS). */
export interface Limits {
	/** pictures checked at most */
	readonly imgs: number;
	/** pages opened at most */
	readonly pages: number;
	/** pictures taken from each page */
	readonly per: number;
}

/** A picture address waiting to be checked. */
export interface ImageJob {
	readonly url: string;
	readonly pri: number;
	/** where it came from (an engine's name, "the link you gave") */
	readonly from: string;
	/** the page it was named on, or '' */
	readonly page: string;
}
/** A page waiting to be read for its pictures. */
export interface PageJob {
	readonly url: string;
	/** the address without its #part: one read per page */
	readonly key: string;
	readonly from: string;
}

/** `engineSearch` by the picture's link. */
export function linkJob(id: EngineId, link: string): Record<string, unknown> {
	return { engine: id, url: ENGINES[id].byUrl + encodeURIComponent(link), wait: LINK_WAIT_MS };
}

/** `engineSearch` with the picture itself (`b64`: the JPEG, base64). */
export function postJob(id: EngineId, b64: string): Record<string, unknown> {
	const { action, fileField, fields } = ENGINES[id].post;
	return {
		engine: id,
		post: { action, fields: { ...fields }, fileField, name: POST_NAME, mime: POST_MIME, b64 },
		wait: POST_WAIT_MS
	};
}

/** Send the picture itself? When there was no link to try; else, while the search still runs, when the link search
 *  failed (`byLink` null: its call threw) or gave too little. Not after a robot check. */
export function needsPost(usedLink: boolean, byLink: EngineAnswer | null, live: boolean): boolean {
	if (!usedLink) return true;
	if (!live) return false;
	return !byLink || (byLink.ok && !byLink.blocked && byLink.urls.length < LINK_ENOUGH);
}

/** Priority of `v`, the `i`-th of the versions of an address `u` an engine listed. */
export function listedPri(v: string, u: string, i: number): number {
	return (
		(v === u ? PRI.listed : PRI.upgrade - i) +
		(BIG_ADDRESS.test(v) ? PRI.bigBonus : 0) -
		(SMALL_ADDRESS.test(v) ? PRI.smallPenalty : 0)
	);
}

/** One read per page: its address without the #part; null for a site's front page or what isn't an address. */
export function pageKey(u: string): string | null {
	try {
		const x = new URL(u);
		if (x.pathname === '/' && !x.search) return null;
		return x.origin + x.pathname + x.search;
	} catch {
		return null;
	}
}

/** What an engine's addresses become: picture jobs (with their bigger versions), and pages when `pagesOn`. `pictures`
 *  counts the picture addresses listed. */
export function feedPlan(
	urls: readonly string[],
	from: string,
	pagesOn: boolean
): { images: ImageJob[]; pages: PageJob[]; pictures: number } {
	const images: ImageJob[] = [];
	const pages: PageJob[] = [];
	let pictures = 0;
	for (const u of urls) {
		if (skipped(u) || JUNK.test(u)) continue;
		if (looksImage(u)) {
			upgrades(u).forEach((v, i) =>
				images.push({ url: v, pri: listedPri(v, u, i), from, page: '' })
			);
			pictures++;
		} else if (pagesOn) {
			const key = pageKey(u);
			if (key) pages.push({ url: u, key, from });
		}
	}
	return { images, pages, pictures };
}

/** The picture jobs of a page read: each named picture and its bigger versions. */
export function pagePictureJobs(
	list: readonly PageImage[],
	from: string,
	page: string
): ImageJob[] {
	return list.flatMap((c) =>
		upgrades(c.url).map((v, i) => ({
			url: v,
			pri:
				Math.min(PRI.pageMax, c.score * PRI.pageScale) +
				(v === c.url ? 0 : PRI.pageUpgrade - i * PRI.pageStep),
			from,
			page
		}))
	);
}

/** How far a search is, as the queue sees it. */
export interface QueueView {
	readonly images: number;
	readonly pages: number;
	readonly active: number;
	readonly doneImgs: number;
	readonly donePages: number;
	readonly lim: Limits;
	readonly pagesOn: boolean;
}

/** What to fetch next: a picture while any wait (and the depth allows), else a page, else nothing. */
export function nextKind(q: QueueView): 'image' | 'page' | null {
	if (q.images && q.doneImgs + q.active < q.lim.imgs + QUEUE_SLACK) return 'image';
	if (q.pagesOn && q.pages && q.donePages < q.lim.pages && q.doneImgs < q.lim.imgs) return 'page';
	return null;
}

/** Index of the job with the highest priority (the first of equals); -1 when none. */
export function topIndex(jobs: readonly ImageJob[]): number {
	let best = -1;
	jobs.forEach((j, i) => {
		if (best < 0 || j.pri > (jobs[best]?.pri ?? 0)) best = i;
	});
	return best;
}

/** Past the depth's limit only the surest pictures are still checked. */
export const worthChecking = (pri: number, doneImgs: number, lim: Limits): boolean =>
	doneImgs < lim.imgs || pri >= MUST_CHECK;

/** Big enough to list? Copies smaller than the input are left out unless asked for (or, with cropped matches on, a
 *  copy wider or taller than it, which may hold more than it). */
export function bigEnough(
	w: number,
	h: number,
	inW: number,
	inH: number,
	small: boolean,
	loose: boolean
): boolean {
	if (w < MIN_COPY_PX || h < MIN_COPY_PX) return false;
	if (small || w * h >= inW * inH * SMALLER_SHARE) return true;
	return loose && (w > inW * LOOSE_GROW || h > inH * LOOSE_GROW);
}

/** What an engine's chip says. */
export type Note =
	| { readonly key: 'counts'; readonly pictures: number; readonly pages: number }
	| { readonly key: 'ask' }
	| { readonly key: 'refused'; readonly status: number }
	| { readonly key: 'nothing' }
	| { readonly key: 'noAnswer' }
	| { readonly key: 'unreachable'; readonly error: string };
export type ChipState = 'run' | 'ok' | 'bad' | 'ask';
export interface Chip {
	readonly state: ChipState;
	readonly note: Note | null;
}

export const RUNNING: Chip = { state: 'run', note: null };

/** The chip after an engine answered and its addresses were fed (`pictures` picture addresses, `pages` new pages). */
export function chipOf(a: EngineAnswer, pictures: number, pages: number): Chip {
	if (!a.ok) return { state: 'bad', note: { key: 'noAnswer' } };
	const any = pictures + pages > 0;
	if (a.blocked) return { state: 'ask', note: { key: 'ask' } };
	if (a.status >= 400 && !any) return { state: 'bad', note: { key: 'refused', status: a.status } };
	return any
		? { state: 'ok', note: { key: 'counts', pictures, pages } }
		: { state: 'bad', note: { key: 'nothing' } };
}

/** The chip after the engine's call failed with `error` (the host's code). */
export function chipOfError(error: string): Chip {
	return error === 'no-page' || !error
		? { state: 'bad', note: { key: 'noAnswer' } }
		: { state: 'bad', note: { key: 'unreachable', error: error.slice(0, NOTE_MAX) } };
}

/** The progress bar's fill, %: pictures checked of those there will be, small while only the engines are asked. */
export function progressPct(
	doneImgs: number,
	queued: number,
	enginesLeft: number,
	lim: Limits
): number {
	if (enginesLeft && !doneImgs) return PROGRESS_MIN;
	const pct = Math.round((doneImgs / Math.max(1, Math.min(lim.imgs, doneImgs + queued))) * 100);
	return Math.max(PROGRESS_MIN, Math.min(PROGRESS_MAX, pct));
}

/** The status line's parts; texts.ts puts them into words. */
export interface Status {
	readonly phase: 'running' | 'stopped' | 'done';
	/** engines still being asked */
	readonly asking: boolean;
	readonly checked: number;
	readonly pages: number;
	readonly found: number;
}

export function statusOf(run: {
	readonly on: boolean;
	readonly stopped: boolean;
	readonly enginesLeft: number;
	readonly doneImgs: number;
	readonly donePages: number;
	readonly found: readonly unknown[];
}): Status {
	return {
		phase: run.on ? 'running' : run.stopped ? 'stopped' : 'done',
		asking: run.on && run.enginesLeft > 0,
		checked: run.doneImgs,
		pages: run.donePages,
		found: run.found.length
	};
}
