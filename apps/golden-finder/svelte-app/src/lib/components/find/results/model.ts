// What the list of copies says, pure: each copy's size tag, the best copy's lines, which message an empty result gets,
// when the best is saved by itself, and the History entry of a finished search.
import type { HistoryEntry } from '#lib/components/history/index.js';
import { type DepthId, ENGINE_IDS, type EngineId } from '#lib/components/options/index.js';
import type { Found } from '#lib/match/index.js';
import type { Chip } from '../search/model.js';
import type { Input } from '../types.js';
import { BIGGER, SMALLER, TIMES_FROM } from './data.js';

/** A copy's size next to the input's: so many times bigger, so many % more pixels, smaller, or the same. */
export type SizeTag =
	| { readonly key: 'times'; readonly times: number }
	| { readonly key: 'more'; readonly pct: number }
	| { readonly key: 'smaller' }
	| { readonly key: 'same' };

export const isBigger = (r: Pick<Found, 'w' | 'h'>, inPx: number): boolean =>
	r.w * r.h > inPx * BIGGER;

export function sizeTag(r: Pick<Found, 'w' | 'h' | 'ratio'>, inPx: number): SizeTag {
	const px = (r.w * r.h) / inPx;
	if (px > BIGGER) {
		return r.ratio >= TIMES_FROM
			? { key: 'times', times: r.ratio }
			: { key: 'more', pct: Math.round((px - 1) * 100) };
	}
	return px < SMALLER ? { key: 'smaller' } : { key: 'same' };
}

/** The best copy's card: its headline, how much bigger it is (null: not bigger), and a note about enlarged copies. */
export interface BestView {
	readonly headline: 'soFar' | 'found' | 'noneYet' | 'noneFound';
	readonly gain: SizeTag | null;
	readonly note: 'soft' | 'softBigger' | null;
}

export function bestView(
	best: Found,
	list: readonly Found[],
	inPx: number,
	running: boolean
): BestView {
	const bigger = isBigger(best, inPx);
	const headline = bigger ? (running ? 'soFar' : 'found') : running ? 'noneYet' : 'noneFound';
	const note = best.soft
		? 'soft'
		: list.some((r) => r.soft && r.w * r.h > best.w * best.h)
			? 'softBigger'
			: null;
	return { headline, gain: bigger ? sizeTag(best, inPx) : null, note };
}

/** Why nothing was found. */
export type EmptyMessage =
	| { readonly key: 'ask' }
	| { readonly key: 'failed'; readonly refused: readonly { engine: EngineId; status: number }[] }
	| { readonly key: 'none'; readonly small: boolean; readonly deeper: boolean };

/** An engine wants a robot check; or every engine failed (naming those that refused); or there just is no copy. */
export function emptyMessage(
	chips: Partial<Record<EngineId, Chip>>,
	small: boolean,
	depth: DepthId
): EmptyMessage {
	const asked = ENGINE_IDS.flatMap((engine) => {
		const chip = chips[engine];
		return chip ? [{ engine, chip }] : [];
	});
	if (asked.some((a) => a.chip.state === 'ask')) return { key: 'ask' };
	if (asked.length && asked.every((a) => a.chip.state === 'bad')) {
		return {
			key: 'failed',
			refused: asked.flatMap(({ engine, chip }) =>
				chip.note?.key === 'refused' ? [{ engine, status: chip.note.status }] : []
			)
		};
	}
	return { key: 'none', small, deeper: depth !== 'deep' };
}

/** Save the best copy by itself at the end? Only when asked to, only when it is bigger than the input, and not when
 *  it is already saved (or being saved). */
export const shouldAutoSave = (
	save: boolean,
	best: Found | null,
	inPx: number,
	known = false
): best is Found => save && !known && !!best && isBigger(best, inPx);

/** What History keeps of a finished search. */
export function historyEntryOf(
	at: number,
	input: Pick<Input, 'small' | 'w' | 'h'>,
	n: number,
	best: Found | null
): HistoryEntry {
	return {
		at,
		thumb: input.small,
		w: input.w,
		h: input.h,
		n,
		best: best ? { url: best.url, w: best.w, h: best.h, host: best.host, page: best.page } : null
	};
}

/** The folder of a saved file's path ('' when it has none). */
export function folderOf(path: string): string {
	const i = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'));
	return i > 0 ? path.slice(0, i) : '';
}

/** The file name of a saved file's path. */
export const baseName = (path: string): string => path.split(/[\\/]/).pop() ?? '';

/** Why a save failed, from the desktop app's error code. */
export type SaveProblem =
	| { readonly key: 'write' | 'badUrl' | 'tooBig' | 'network' | 'refused' }
	| { readonly key: 'http'; readonly status: number };

export function saveProblemOf(code: string): SaveProblem {
	const http = /^http-(\d+)$/.exec(code);
	if (http) return { key: 'http', status: Number(http[1]) };
	if (code === 'write') return { key: 'write' };
	if (code === 'bad-url') return { key: 'badUrl' };
	if (code === 'too-big') return { key: 'tooBig' };
	if (code === 'network') return { key: 'network' };
	return { key: 'refused' };
}

/** After the desktop app's download failed with `code`, is fetching it the way it was found worth a try? Only when
 *  the site refused it or couldn't be reached. */
export const worthRefetching = (code: string): boolean =>
	code === 'network' || /^http-\d+$/.test(code);
