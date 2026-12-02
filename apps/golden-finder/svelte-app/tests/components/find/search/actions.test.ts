import { prop } from '@agoldenhub/types';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { history } from '#lib/components/history/index.js';
import { pictures } from '#lib/components/find/picture.js';
import { another, retry, start, stop } from '#lib/components/find/search/actions.js';
import type { Run } from '#lib/components/find/search/run.svelte.js';
import { find } from '#lib/components/find/state.svelte.js';
import { options } from '#lib/components/options/index.js';
import { toast } from '#lib/state/index.js';
import {
	callsOf,
	fakeHost,
	fakeInput,
	type FakeSpec,
	grabbedPage,
	grabbedPicture,
	openFake,
	released
} from '../fakes.js';

const mine: FakeSpec = { w: 600, h: 400, scene: 1 };
const big = 'https://i.example.com/big.jpg';
const other = 'https://i.example.com/other.jpg';
const pictureAt: Record<string, FakeSpec> = {
	[big]: { w: 1200, h: 800, scene: 1 },
	[other]: { w: 1200, h: 800, scene: 2 },
	'https://i.example.com/small.jpg': { w: 300, h: 200, scene: 1 }
};
const grabPicture = (args: Record<string, unknown>) => {
	const url = String(args.url);
	const spec = pictureAt[url];
	return spec ? grabbedPicture(spec, url) : { ok: false, status: 404 };
};
const engine =
	(urls: string[], more = {}) =>
	() => ({
		ok: true,
		urls,
		blocked: false,
		status: 200,
		...more
	});
const done = async (): Promise<Run> => {
	await vi.waitFor(() => {
		expect(find.run?.on).toBe(false);
	});
	const run = find.run;
	if (!run) throw new Error('no search');
	return run;
};

beforeEach(() => {
	localStorage.clear();
	options.load();
	history.load();
	find.clear();
	toast.close();
	pictures.open = openFake;
	released.count = 0;
	options.setEngine('yandex', true);
	find.setInput(fakeInput(mine));
});
afterEach(() => {
	vi.useRealTimers();
	stop();
	delete window.HUBW;
});

describe('starting', () => {
	test('in a plain browser it says it needs the app and starts nothing', () => {
		start();
		expect([find.run, toast.message]).toEqual([
			null,
			'Searching works in the Windows and Linux apps.'
		]);
	});

	test('with every engine off it says where to switch one on', () => {
		fakeHost();
		options.setEngine('yandex', false);
		start();
		expect([find.run, toast.message]).toEqual([
			null,
			'Switch on at least one search engine first: Settings → Where to look.'
		]);
	});

	test('it closes the engine windows of the last search first', () => {
		const call = fakeHost();
		start();
		expect(call.mock.calls[0]?.[0]).toBe('engineClose');
	});
});

describe('an engine', () => {
	test('a picture without a link is sent as itself; copies of it are listed, others not', async () => {
		const call = fakeHost({ engineSearch: engine([big, other]), grab: grabPicture });
		start();
		const run = await done();
		const jobs = callsOf(call, 'engineSearch');
		expect([jobs.length, jobs[0]?.engine, prop(jobs[0]?.post, 'b64')]).toEqual([
			1,
			'yandex',
			'QUJD'
		]);
		expect(run.found.map((r) => [r.url, r.kind, r.from])).toEqual([[big, 'same', 'Yandex']]);
		expect(run.chips.yandex).toEqual({
			state: 'ok',
			note: { key: 'counts', pictures: 2, pages: 0 }
		});
		expect(released.count).toBe(2);
	});

	test('a picture from a link: the link first, then the picture when the link gave too little', async () => {
		find.setInput(fakeInput(mine, { url: 'https://e.com/mine.jpg' }));
		const call = fakeHost({ engineSearch: engine([big]), grab: grabPicture });
		start();
		await done();
		const jobs = callsOf(call, 'engineSearch');
		expect([jobs.length, 'url' in (jobs[0] ?? {}), 'post' in (jobs[1] ?? {})]).toEqual([
			2,
			true,
			true
		]);
	});

	test('a link that gave 30 addresses is enough', async () => {
		find.setInput(fakeInput(mine, { url: 'https://e.com/mine.jpg' }));
		const urls = Array.from({ length: 30 }, (_, i) => `https://e.com/p${i}`);
		const call = fakeHost({ engineSearch: engine(urls), grab: grabPicture });
		start();
		await done();
		expect(callsOf(call, 'engineSearch')).toHaveLength(1);
	});

	test('the link given is checked itself, with its page as referer', async () => {
		find.setInput(fakeInput(mine, { url: big, page: 'https://e.com/post' }));
		const call = fakeHost({ engineSearch: engine([]), grab: grabPicture });
		start();
		const run = await done();
		expect(callsOf(call, 'grab')[0]).toEqual(
			expect.objectContaining({ url: big, referer: 'https://e.com/post' })
		);
		expect(run.found[0]?.from).toBe('the link you gave');
	});

	test('a robot check: its chip asks to be answered', async () => {
		fakeHost({ engineSearch: engine([], { blocked: true }) });
		start();
		const run = await done();
		expect(run.chips.yandex?.state).toBe('ask');
	});

	test('refused (an error status) and failed (a host error) chips', async () => {
		options.setEngine('bing', true);
		fakeHost({
			engineSearch: (args) =>
				args.engine === 'bing' ? { error: 'timeout' } : { ok: true, urls: [], status: 403 }
		});
		start();
		const run = await done();
		expect([run.chips.yandex?.note, run.chips.bing?.note]).toEqual([
			{ key: 'refused', status: 403 },
			{ key: 'unreachable', error: 'timeout' }
		]);
	});

	test('a link search that fails while the search runs: the picture itself is sent', async () => {
		find.setInput(fakeInput(mine, { url: 'https://e.com/mine.jpg' }));
		const call = fakeHost({
			engineSearch: (args) => ('url' in args ? { error: 'timeout' } : { ok: true, urls: [big] }),
			grab: grabPicture
		});
		start();
		const run = await done();
		expect([
			callsOf(call, 'engineSearch').length,
			run.found.length,
			run.chips.yandex?.state
		]).toEqual([2, 1, 'ok']);
	});

	test('Retry asks a failed engine again with the picture itself, and the search goes on', async () => {
		find.setInput(fakeInput(mine, { url: 'https://e.com/mine.jpg' }));
		let fail = true;
		const call = fakeHost({
			engineSearch: () => (fail ? { error: 'no-page' } : { ok: true, urls: [big], status: 200 }),
			grab: grabPicture
		});
		start();
		await done();
		fail = false;
		retry('yandex');
		const run = await done();
		expect(Object.keys(callsOf(call, 'engineSearch').at(-1) ?? {})).toContain('post');
		expect(run.found).toHaveLength(1);
	});
});

describe('pages and limits', () => {
	test('with "Look inside the pages" on, the pictures on a page are checked', async () => {
		options.set('pages', true);
		const page = 'https://blog.example.com/post/1';
		fakeHost({
			engineSearch: engine([page]),
			grab: (args) =>
				args.url === page ? grabbedPage(`<img src="${big}">`, page) : grabPicture(args)
		});
		start();
		const run = await done();
		expect([run.donePages, run.found[0]?.page]).toEqual([1, page]);
	});

	test('pages are not opened when it is off', async () => {
		const call = fakeHost({ engineSearch: engine(['https://blog.example.com/post/1']) });
		start();
		await done();
		expect(callsOf(call, 'grab')).toEqual([]);
	});

	test('smaller copies only when asked for', async () => {
		const small = 'https://i.example.com/small.jpg';
		fakeHost({ engineSearch: engine([small]), grab: grabPicture });
		start();
		expect((await done()).found).toEqual([]);
		options.set('small', true);
		start();
		expect((await done()).found.map((r) => r.url)).toEqual([small]);
	});

	test('a big copy that looks blown up is marked soft', async () => {
		const soft = 'https://i.example.com/soft.jpg';
		pictureAt[soft] = { w: 2400, h: 1600, scene: 1, soft: true };
		fakeHost({ engineSearch: engine([soft]), grab: grabPicture });
		start();
		expect((await done()).found[0]?.soft).toBe(true);
	});
});

describe('finishing', () => {
	test('History on: the search is kept with its best copy', async () => {
		options.set('hist', true);
		fakeHost({ engineSearch: engine([big]), grab: grabPicture });
		start();
		await done();
		const kept = history.list[0];
		expect([kept?.w, kept?.h, kept?.n, kept?.best?.url]).toEqual([600, 400, 1, big]);
	});

	test('History off: nothing is kept', async () => {
		fakeHost({ engineSearch: engine([big]), grab: grabPicture });
		start();
		await done();
		expect(history.list).toEqual([]);
	});

	test('"Save the best one by itself" saves a bigger best, even with History off', async () => {
		options.set('save', true);
		const call = fakeHost({
			engineSearch: engine([big]),
			grab: grabPicture,
			saveUrl: () => ({ path: '/p/finder.jpg', name: 'finder.jpg' })
		});
		start();
		await done();
		await vi.waitFor(() => {
			expect(callsOf(call, 'saveUrl')).toEqual([
				{ url: big, name: 'finder-1200x800-i.example.com.jpg' }
			]);
		});
	});

	test('Retry after the end: still one History entry and one save', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		options.set('hist', true);
		options.set('save', true);
		const call = fakeHost({
			engineSearch: engine([big]),
			grab: grabPicture,
			saveUrl: () => ({ path: '/p/finder.jpg', name: 'finder.jpg' })
		});
		start();
		await done();
		await vi.waitFor(() => {
			expect(find.saved[big]).toBeDefined();
		});
		const at = history.list[0]?.at;
		vi.setSystemTime(Date.now() + 60000);
		retry('yandex');
		await done();
		await Promise.resolve();
		expect([history.list.length, history.list[0]?.at, callsOf(call, 'saveUrl').length]).toEqual([
			1,
			at,
			1
		]);
	});

	test('nothing is saved by itself when it is off, or when the best is not bigger', async () => {
		const same = 'https://i.example.com/same.jpg';
		pictureAt[same] = { w: 600, h: 400, scene: 1 };
		const call = fakeHost({ engineSearch: engine([big]), grab: grabPicture });
		start();
		await done();
		options.set('save', true);
		const call2 = fakeHost({ engineSearch: engine([same]), grab: grabPicture });
		start();
		await done();
		expect([callsOf(call, 'saveUrl'), callsOf(call2, 'saveUrl')]).toEqual([[], []]);
	});
});

describe('one search at a time', () => {
	const held = () => {
		let answer: (v: unknown) => void = () => undefined;
		const call = fakeHost({ grab: grabPicture });
		call.mockImplementation((name: string, args: Record<string, unknown>) =>
			name === 'engineSearch'
				? new Promise<unknown>((resolve) => {
						answer = resolve;
					})
				: Promise.resolve(name === 'grab' ? grabPicture(args) : {})
		);
		return {
			call,
			answer: (v: unknown) => {
				answer(v);
			}
		};
	};

	test('Stop: a late answer fetches nothing', async () => {
		const { call, answer } = held();
		start();
		const run = find.run;
		stop();
		answer({ ok: true, urls: [big], status: 200 });
		await vi.waitFor(() => {
			expect(run?.enginesLeft).toBe(0);
		});
		expect([callsOf(call, 'grab'), run?.found, run?.stopped]).toEqual([[], [], true]);
	});

	test('a new picture: the old search is dropped and its answers ignored', async () => {
		const { call, answer } = held();
		start();
		const old = find.run;
		find.setInput(fakeInput({ w: 800, h: 800, scene: 3 }));
		answer({ ok: true, urls: [big], status: 200 });
		await Promise.resolve();
		await Promise.resolve();
		expect([find.run, old?.chips.yandex?.state, callsOf(call, 'grab')]).toEqual([null, 'run', []]);
	});

	test('Another picture: back to the start, the engine windows closed', () => {
		const call = fakeHost();
		find.link = 'https://e.com';
		another();
		expect([find.input, find.link, callsOf(call, 'engineClose')]).toEqual([null, '', [{}]]);
	});
});
