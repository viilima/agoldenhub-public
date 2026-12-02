import { describe, expect, test } from 'vitest';
import {
	baseName,
	bestView,
	emptyMessage,
	folderOf,
	historyEntryOf,
	shouldAutoSave,
	sizeTag
} from '#lib/components/find/results/model.js';
import { texts } from '#lib/components/find/results/texts.js';
import type { Chip } from '#lib/components/find/search/model.js';
import type { Found } from '#lib/match/index.js';

const inPx = 1000 * 1000;
const copy = (w: number, h: number, more: Partial<Found> = {}): Found => ({
	url: `https://e.com/${w}x${h}.jpg`,
	w,
	h,
	bytes: w * h,
	type: 'jpg',
	kind: 'same',
	d: 0,
	part: 0,
	from: 'Yandex',
	page: '',
	host: 'e.com',
	ratio: Math.sqrt((w * h) / inPx),
	thumb: '',
	...more
});

describe('size tags', () => {
	test('twice as wide and tall or more: times', () => {
		expect(texts.tag(sizeTag(copy(2000, 2000), inPx))).toBe('×2.0 bigger');
	});
	test('bigger: % more pixels', () => {
		expect(texts.tag(sizeTag(copy(1200, 1000), inPx))).toBe('+20% pixels');
	});
	test('within 2 %: same size; under: smaller', () => {
		expect([
			texts.tag(sizeTag(copy(1010, 1000), inPx)),
			texts.tag(sizeTag(copy(1000, 970), inPx))
		]).toEqual(['same size', 'smaller']);
	});
	test('each kind has its words', () => {
		expect(texts.kinds.wider).toBe('Wider: yours is cut from this');
	});
});

describe('the best copy', () => {
	test('bigger: biggest so far while running, biggest found once done, with its gain', () => {
		const best = copy(1500, 1000);
		const running = bestView(best, [best], inPx, true);
		expect([running.headline, bestView(best, [best], inPx, false).headline]).toEqual([
			'soFar',
			'found'
		]);
		expect(running.gain && texts.gain(running.gain)).toBe('50% more pixels than yours');
	});
	test('not bigger: no bigger copy (yet), no gain', () => {
		const best = copy(1000, 1000);
		expect([bestView(best, [best], inPx, true), bestView(best, [best], inPx, false)]).toEqual([
			{ headline: 'noneYet', gain: null, note: null },
			{ headline: 'noneFound', gain: null, note: null }
		]);
	});
	test('an enlarged pick says so; a bigger enlarged one in the list is mentioned', () => {
		const soft = copy(3000, 3000, { soft: true });
		const real = copy(2000, 2000);
		expect(bestView(soft, [soft], inPx, false).note).toBe('soft');
		expect(bestView(real, [soft, real], inPx, false).note).toBe('softBigger');
	});
});

describe('empty result', () => {
	const ok = { state: 'ok', note: null } as const;
	const bad = (status = 0): Chip => ({
		state: 'bad',
		note: status ? { key: 'refused', status } : { key: 'nothing' }
	});
	const name = (id: string) => id.toUpperCase();

	test('an engine wants a robot check', () => {
		const m = emptyMessage(
			{ yandex: bad(), bing: { state: 'ask', note: { key: 'ask' } } },
			false,
			'normal'
		);
		expect(m).toEqual({ key: 'ask' });
	});
	test('every engine failed: those that refused are named', () => {
		const m = emptyMessage({ yandex: bad(), bing: bad(429) }, false, 'normal');
		expect(texts.empty(m, name)).toBe(
			"BING refused the search (error 429). The search engines didn't give anything this time. Press Open on one to see its page, or try again in a moment."
		);
	});
	test('engines answered: no copy at least as big, and the deeper search mentioned', () => {
		expect(texts.empty(emptyMessage({ yandex: ok }, false, 'normal'), name)).toBe(
			'No copy of this picture was found that is at least as big as yours. Settings has a deeper search.'
		);
		expect(texts.empty(emptyMessage({ yandex: ok, bing: bad() }, true, 'deep'), name)).toBe(
			'No copy of this picture was found.'
		);
	});
	test('no engine asked (only the link) counts as none found', () => {
		expect(emptyMessage({}, false, 'quick')).toEqual({ key: 'none', small: false, deeper: true });
	});
});

describe('the end of a search', () => {
	test('auto-save only when on, and only for a bigger copy', () => {
		const big = copy(1100, 1000);
		expect([
			shouldAutoSave(true, big, inPx),
			shouldAutoSave(false, big, inPx),
			shouldAutoSave(true, copy(1000, 1000), inPx),
			shouldAutoSave(true, null, inPx)
		]).toEqual([true, false, false, false]);
	});
	test('the History entry: the small picture, its size, the count and the best', () => {
		const best = copy(2000, 1000, { page: 'https://e.com/p' });
		expect(historyEntryOf(7, { small: 's', w: 10, h: 20 }, 3, best)).toEqual({
			at: 7,
			thumb: 's',
			w: 10,
			h: 20,
			n: 3,
			best: { url: best.url, w: 2000, h: 1000, host: 'e.com', page: 'https://e.com/p' }
		});
		expect(historyEntryOf(7, { small: 's', w: 10, h: 20 }, 0, null).best).toBe(null);
	});
	test('a saved path: its folder and file name, either slash', () => {
		expect([
			folderOf('C:\\Pics\\a.jpg'),
			folderOf('/home/u/a.jpg'),
			folderOf('a.jpg'),
			baseName('/home/u/a.jpg')
		]).toEqual(['C:\\Pics', '/home/u', '', 'a.jpg']);
	});
});
