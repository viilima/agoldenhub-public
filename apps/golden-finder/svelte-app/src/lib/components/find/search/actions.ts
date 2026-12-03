// The search: ask the engines switched on (by link first, then with the picture), collect every address, fetch the
// pictures (and, when asked, the pages) seven at a time, keep those that are the same picture, then pick the best.
// One search at a time: a new picture, Stop or Another picture end it, and answers for an older one are dropped.
import { errorMessage } from '@agoldenhub/types';
import { hostOf, pageImages, upgrades } from '#lib/addresses/index.js';
import { call, hasHost } from '#lib/bridge.js';
import { keep } from '#lib/components/history/index.js';
import { DEPTHS, type EngineId, optionTexts, options } from '#lib/components/options/index.js';
import {
	bestOf,
	type Found,
	needsEnlargedCheck,
	ratioOf,
	relate,
	THUMB_LONG_SIDE,
	THUMB_QUALITY,
	typeOf
} from '#lib/match/index.js';
import { toast } from '#lib/state/index.js';
import { engineAnswerOf, type EngineAnswer, grab, type Grabbed } from '../answers.js';
import { pictures } from '../picture.js';
import { save } from '../results/actions.js';
import { historyEntryOf, shouldAutoSave } from '../results/model.js';
import { find } from '../state.svelte.js';
import {
	COPY_GRAB,
	NEEDS_APP_MS,
	NO_ENGINES_MS,
	NOT_PICTURE_TYPE,
	PAGE_GRAB,
	PRI,
	WORKERS
} from './data.js';
import {
	bigEnough,
	chipOf,
	chipOfError,
	feedPlan,
	type ImageJob,
	linkJob,
	needsPost,
	type PageJob,
	pagePictureJobs,
	postJob,
	RUNNING,
	worthChecking
} from './model.js';
import { Run } from './run.svelte.js';
import { texts } from './texts.js';

const ignore = (): undefined => undefined;
/** this search is still the one on screen */
const current = (run: Run): boolean => find.run === run;
/** …and still running */
const live = (run: Run): boolean => current(run) && run.on;

/** Starts a search for the picture on screen (ending one that runs). */
export function start(): void {
	const input = find.input;
	if (!input) return;
	const ids = options.engines;
	if (!ids.length) {
		toast.show(texts.noEngines, NO_ENGINES_MS);
		return;
	}
	if (!hasHost()) {
		toast.show(texts.needsApp, NEEDS_APP_MS);
		return;
	}
	stop();
	const run = new Run(input, DEPTHS[options.current.depth], Date.now());
	find.run = run;
	void call('engineClose', {}).catch(ignore);
	if (input.url) {
		for (const url of upgrades(input.url)) {
			run.addImage({ url, pri: PRI.link, from: texts.linkSource, page: input.page });
		}
	}
	for (const id of ids) void runEngine(run, id, false);
	pump(run);
}

/** Ends the running search; what it found stays. */
export function stop(): void {
	const run = find.run;
	if (!run?.on) return;
	run.on = false;
	run.stopped = true;
}

/** Back to choosing a picture; the engines' windows are closed. */
export function another(): void {
	stop();
	find.clear();
	if (hasHost()) void call('engineClose', {}).catch(ignore);
}

/** An engine's Retry: asks it again (with the picture itself when it failed), restarting a finished search. */
export function retry(id: EngineId): void {
	const run = find.run;
	if (!run) return;
	const forcePost = run.chips[id]?.state === 'bad';
	run.stopped = false;
	run.on = true;
	void runEngine(run, id, forcePost);
}

/** An engine's Open: shows its own results window. */
export function showEngine(id: EngineId): void {
	void call('engineShow', { engine: id }).catch(ignore);
}

async function runEngine(run: Run, id: EngineId, forcePost: boolean): Promise<void> {
	run.setChip(id, RUNNING);
	run.enginesLeft++;
	try {
		const usedLink = !!run.input.url && !forcePost;
		let answer: EngineAnswer | null = null;
		let linkError = '';
		if (usedLink) {
			try {
				answer = engineAnswerOf(await call('engineSearch', linkJob(id, run.input.url)));
			} catch (e) {
				linkError = errorMessage(e);
			}
		}
		if (needsPost(usedLink, answer, live(run))) {
			answer = engineAnswerOf(await call('engineSearch', postJob(id, run.input.b64)));
		}
		if (!current(run)) return;
		if (!answer) {
			run.setChip(id, chipOfError(linkError));
			return;
		}
		const plan = feedPlan(answer.urls, optionTexts.engines[id].name, options.current.pages);
		for (const job of plan.images) run.addImage(job);
		const pages = plan.pages.filter((job) => run.addPage(job)).length;
		run.setChip(id, chipOf(answer, plan.pictures, pages));
	} catch (e) {
		if (current(run)) run.setChip(id, chipOfError(errorMessage(e)));
	} finally {
		if (current(run)) {
			run.enginesLeft--;
			pump(run);
		}
	}
}

/** Keeps WORKERS fetches going; when nothing is left to fetch or ask, the search is done. */
function pump(run: Run): void {
	if (!live(run)) return;
	while (run.active < WORKERS) {
		const job = run.take(options.current.pages);
		if (!job) break;
		run.active++;
		const work = 'image' in job ? checkImage(run, job.image) : readPage(run, job.page);
		void work.catch(ignore).finally(() => {
			run.active--;
			pump(run);
		});
	}
	if (!run.active && !run.enginesLeft) finish(run);
}

async function checkImage(run: Run, job: ImageJob): Promise<void> {
	if (!worthChecking(job.pri, run.doneImgs, run.lim)) return;
	run.doneImgs++;
	const r = await grab({ ...COPY_GRAB, url: job.url, referer: job.page });
	if (!live(run) || !r.ok || NOT_PICTURE_TYPE.test(r.type)) return;
	const blob = new Blob([r.bytes], { type: r.type.startsWith('image/') ? r.type : 'image/jpeg' });
	let pic;
	try {
		pic = await pictures.open(blob);
	} catch {
		return;
	}
	try {
		const { input } = run;
		const { small, loose } = options.current;
		if (!live(run) || !bigEnough(pic.w, pic.h, input.w, input.h, small, loose)) return;
		const rel = relate(input.fp, pic.mini(), loose);
		if (!rel) return;
		const url = r.url || job.url;
		const ratio = ratioOf(pic.w, pic.h, input.w, input.h);
		const soft = needsEnlargedCheck(rel.kind, ratio) ? pic.enlarged() : null;
		const copy: Found = {
			url,
			w: pic.w,
			h: pic.h,
			bytes: r.bytes.length,
			type: typeOf(r.type, job.url),
			kind: rel.kind,
			d: rel.d,
			part: rel.part ?? 0,
			from: job.from,
			page: job.page,
			host: hostOf(url),
			ratio,
			thumb: pic.jpeg(THUMB_LONG_SIDE, THUMB_QUALITY),
			...(soft ? { e1: soft.e1, fall: soft.fall, soft: soft.soft } : {})
		};
		run.addFound(copy, `${pic.w}x${pic.h}:${r.bytes.length}`);
	} finally {
		pic.release();
	}
}

async function readPage(run: Run, job: PageJob): Promise<void> {
	run.donePages++;
	const r: Grabbed = await grab({ ...PAGE_GRAB, url: job.url });
	if (!live(run) || !r.ok) return;
	const at = r.url || job.url;
	if (r.type.startsWith('image/')) {
		run.addImage({ url: at, pri: PRI.pageWasPicture, from: job.from, page: '' });
		return;
	}
	const html = new TextDecoder().decode(r.bytes);
	for (const image of pagePictureJobs(pageImages(html, at, run.lim.per), job.from, at)) {
		run.addImage(image);
	}
}

/** The end: the best copy picked, kept in History (when on), and saved by itself (when asked and bigger). A search
 *  finishing again (after a Retry) replaces its History entry, and doesn't save a copy already saved. */
function finish(run: Run): void {
	if (!run.on) return;
	run.on = false;
	run.took = Date.now() - run.t0;
	run.historyAt ||= Date.now();
	const best = bestOf(run.found);
	keep(historyEntryOf(run.historyAt, run.input, run.found.length, best));
	const known = !!best && (!!find.saved[best.url] || !!find.saving[best.url]);
	if (shouldAutoSave(options.current.save, best, run.input.w * run.input.h, known)) {
		void save(best, true);
	}
}
