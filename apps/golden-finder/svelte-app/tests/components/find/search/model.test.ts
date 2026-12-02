import { describe, expect, test } from 'vitest';
import {
	bigEnough,
	chipOf,
	chipOfError,
	feedPlan,
	linkJob,
	listedPri,
	needsPost,
	nextKind,
	pageKey,
	pagePictureJobs,
	postJob,
	progressPct,
	statusOf,
	topIndex,
	worthChecking
} from '#lib/components/find/search/model.js';
import { texts } from '#lib/components/find/search/texts.js';

const lim = { imgs: 10, pages: 3, per: 4 };
const answer = (urls: string[], more = {}) => ({
	ok: true,
	urls,
	blocked: false,
	status: 200,
	...more
});

describe('engine jobs', () => {
	test('by link: the engine results address with the link encoded, and the link wait', () => {
		expect(linkJob('yandex', 'https://x.com/a b.jpg')).toEqual({
			engine: 'yandex',
			url: 'https://yandex.com/images/search?rpt=imageview&url=https%3A%2F%2Fx.com%2Fa%20b.jpg',
			wait: 18000
		});
	});

	test('by picture: the form the engine expects, the JPEG named picture.jpg', () => {
		expect(postJob('saucenao', 'QUJD')).toEqual({
			engine: 'saucenao',
			post: {
				action: 'https://saucenao.com/search.php',
				fields: { db: '999' },
				fileField: 'file',
				name: 'picture.jpg',
				mime: 'image/jpeg',
				b64: 'QUJD'
			},
			wait: 20000
		});
	});

	test('Bing gets the picture in a field, with no file field', () => {
		const post = postJob('bing', 'x').post as Record<string, unknown>;
		expect([post.fileField, post.fields]).toEqual([
			'',
			{ imgurl: '', cbir: 'sbi', imageBin: '@b64' }
		]);
	});
});

describe('needsPost', () => {
	test('no link tried: the picture is sent', () => {
		expect(needsPost(false, null, true)).toBe(true);
	});
	test('the link gave fewer than 30 addresses: the picture is sent too', () => {
		expect(needsPost(true, answer(['a']), true)).toBe(true);
	});
	test('30 addresses are enough', () => {
		expect(needsPost(true, answer(Array.from({ length: 30 }, (_, i) => `u${i}`)), true)).toBe(
			false
		);
	});
	test('a robot check, a failed answer or a stopped search: nothing more is sent', () => {
		expect([
			needsPost(true, answer([], { blocked: true }), true),
			needsPost(true, answer([], { ok: false }), true),
			needsPost(true, answer([]), false),
			needsPost(true, null, false)
		]).toEqual([false, false, false, false]);
	});
	test('the link search failed (its call threw) while the search runs: the picture is sent', () => {
		expect(needsPost(true, null, true)).toBe(true);
	});
});

describe('feeding addresses', () => {
	test('the address as listed ranks 5; a guessed bigger version 8, then one less each', () => {
		const u = 'https://e.com/a.jpg';
		expect([
			listedPri(u, u, 3),
			listedPri('https://e.com/b.jpg', u, 0),
			listedPri('https://e.com/c.jpg', u, 1)
		]).toEqual([5, 8, 7]);
	});
	test('an address saying it is big ranks one higher, one saying small three lower', () => {
		expect([
			listedPri('https://e.com/orig.jpg', 'https://e.com/orig.jpg', 0),
			listedPri('https://e.com/thumb.jpg', 'https://e.com/thumb.jpg', 0)
		]).toEqual([6, 2]);
	});

	test('pictures become jobs, engines and junk are skipped, pages only when asked for', () => {
		const urls = [
			'https://i.example.com/a.jpg',
			'https://yandex.com/images/x.jpg',
			'https://e.com/favicon.png',
			'https://blog.example.com/post/1',
			'https://example.org/',
			'not an address'
		];
		const off = feedPlan(urls, 'Yandex', false);
		expect([off.pictures, off.images.map((j) => j.url), off.pages]).toEqual([
			1,
			['https://i.example.com/a.jpg'],
			[]
		]);
		const on = feedPlan(urls, 'Yandex', true);
		expect(on.pages).toEqual([
			{
				url: 'https://blog.example.com/post/1',
				key: 'https://blog.example.com/post/1',
				from: 'Yandex'
			}
		]);
	});

	test('a picture address brings its known bigger versions first', () => {
		const plan = feedPlan(['https://pbs.twimg.com/media/AbC.jpg?name=small'], 'X', false);
		expect(plan.images[0]?.url).toContain('name=orig');
		expect(plan.images.at(-1)?.url).toBe('https://pbs.twimg.com/media/AbC.jpg?name=small');
	});

	test('a page key drops the #part; a front page or a non-address has none', () => {
		expect([
			pageKey('https://e.com/p?a=1#top'),
			pageKey('https://e.com/'),
			pageKey('https://e.com/?q=1'),
			pageKey('nope')
		]).toEqual(['https://e.com/p?a=1', null, 'https://e.com/?q=1', null]);
	});

	test('pictures on a page rank by their score (at most 7), bigger versions a little higher', () => {
		const jobs = pagePictureJobs(
			[
				{ url: 'https://e.com/a.jpg', score: 9 },
				{ url: 'https://e.com/b-300x200.jpg', score: 5 }
			],
			'Bing',
			'https://e.com/page'
		);
		expect(jobs.map((j) => [j.url, Math.round(j.pri * 10) / 10, j.page])).toEqual([
			['https://e.com/a.jpg', 5.4, 'https://e.com/page'],
			['https://e.com/b.jpg', 4, 'https://e.com/page'],
			['https://e.com/b-300x200.jpg', 3, 'https://e.com/page']
		]);
		expect(pagePictureJobs([{ url: 'https://e.com/c.jpg', score: 20 }], 'B', 'p')[0]?.pri).toBe(7);
	});
});

describe('the queue', () => {
	const view = { images: 0, pages: 0, active: 0, doneImgs: 0, donePages: 0, lim, pagesOn: true };
	test('pictures first, while under the limit plus slack', () => {
		expect(nextKind({ ...view, images: 1, pages: 1 })).toBe('image');
		expect(nextKind({ ...view, images: 1, doneImgs: 45, active: 5 })).toBe(null);
		expect(nextKind({ ...view, images: 1, doneImgs: 45, active: 4 })).toBe('image');
	});
	test('then pages, while pages and pictures are under their limits and pages are on', () => {
		expect(nextKind({ ...view, pages: 1 })).toBe('page');
		expect(nextKind({ ...view, pages: 1, pagesOn: false })).toBe(null);
		expect(nextKind({ ...view, pages: 1, donePages: 3 })).toBe(null);
		expect(nextKind({ ...view, pages: 1, doneImgs: 10 })).toBe(null);
	});
	test('nothing waiting: nothing to do', () => {
		expect(nextKind(view)).toBe(null);
	});
	test('the highest priority goes first, the first of equals', () => {
		const job = (pri: number, url: string) => ({ url, pri, from: '', page: '' });
		expect([topIndex([job(1, 'a'), job(5, 'b'), job(5, 'c')]), topIndex([])]).toEqual([1, -1]);
	});
	test('past the limit only the surest pictures are checked', () => {
		expect([
			worthChecking(5, 9, lim),
			worthChecking(5, 10, lim),
			worthChecking(15, 10, lim)
		]).toEqual([true, false, true]);
	});
});

describe('bigEnough', () => {
	test('tiny copies never', () => {
		expect(bigEnough(63, 500, 10, 10, true, true)).toBe(false);
	});
	test('at least 90 % of the pixels by default', () => {
		expect([
			bigEnough(900, 600, 1000, 600, false, false),
			bigEnough(890, 600, 1000, 600, false, false)
		]).toEqual([true, false]);
	});
	test('smaller ones when asked for', () => {
		expect(bigEnough(100, 100, 1000, 1000, true, false)).toBe(true);
	});
	test('with cropped matches, a copy wider or taller than the input though smaller', () => {
		expect([
			bigEnough(1100, 300, 1000, 600, false, true),
			bigEnough(1100, 300, 1000, 600, false, false)
		]).toEqual([true, false]);
	});
});

describe('chips', () => {
	test('addresses found: ok with the counts', () => {
		const chip = chipOf(answer(['a']), 2, 1);
		expect([chip.state, chip.note && texts.note(chip.note)]).toEqual(['ok', '2 pictures, 1 page']);
	});
	test('a robot check: ask', () => {
		expect(chipOf(answer([], { blocked: true }), 3, 0)).toEqual({
			state: 'ask',
			note: { key: 'ask' }
		});
	});
	test('an error status with nothing found: refused', () => {
		const chip = chipOf(answer([], { status: 403 }), 0, 0);
		expect(chip.note && texts.note(chip.note)).toBe('refused the search (error 403)');
	});
	test('an error status with something found still counts', () => {
		expect(chipOf(answer([], { status: 404 }), 1, 0).state).toBe('ok');
	});
	test('nothing found, or a failed answer', () => {
		expect([chipOf(answer([]), 0, 0).note, chipOf(answer([], { ok: false }), 0, 0).note]).toEqual([
			{ key: 'nothing' },
			{ key: 'noAnswer' }
		]);
	});
	test('a failed call: no page means no answer, anything else is cut to 60 letters', () => {
		const long = chipOfError('x'.repeat(80));
		expect([chipOfError('no-page').note, chipOfError('').note]).toEqual([
			{ key: 'noAnswer' },
			{ key: 'noAnswer' }
		]);
		expect(long.note && texts.note(long.note)).toBe(`couldn't be reached (${'x'.repeat(60)})`);
	});
});

describe('progress and status', () => {
	test('one of a kind is said in the singular', () => {
		const one = {
			on: false,
			stopped: false,
			enginesLeft: 0,
			doneImgs: 1,
			donePages: 1,
			found: [1]
		};
		expect(texts.status(statusOf(one))).toBe(
			'Done. 1 picture checked, 1 page opened · 1 copy found.'
		);
		expect(texts.note({ key: 'counts', pictures: 1, pages: 2 })).toBe('1 picture, 2 pages');
	});
	test('a sliver while only the engines are asked', () => {
		expect(progressPct(0, 50, 2, lim)).toBe(4);
	});
	test('checked of those there will be, never over 97 % nor under 4 %', () => {
		expect([
			progressPct(5, 5, 0, lim),
			progressPct(10, 0, 0, lim),
			progressPct(0, 3, 0, lim)
		]).toEqual([50, 97, 4]);
	});

	const run = { on: true, stopped: false, enginesLeft: 1, doneImgs: 0, donePages: 0, found: [] };
	test('running: asking, then pictures and pages checked, and copies found', () => {
		expect(texts.status(statusOf(run))).toBe('Asking the search engines… 0 copies found');
		expect(
			texts.status(statusOf({ ...run, enginesLeft: 0, doneImgs: 12, donePages: 2, found: [1] }))
		).toBe('12 pictures checked, 2 pages opened · 1 copy found');
	});
	test('stopped or done', () => {
		expect(texts.status(statusOf({ ...run, on: false, stopped: true, doneImgs: 3 }))).toBe(
			'Stopped. 3 pictures checked · 0 copies found.'
		);
		expect(texts.status(statusOf({ ...run, on: false, doneImgs: 3, found: [1, 2] }))).toBe(
			'Done. 3 pictures checked · 2 copies found.'
		);
	});
});
