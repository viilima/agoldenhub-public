import { afterEach, beforeEach, expect, test } from 'vitest';
import { save, showSaved, toggleSort } from '#lib/components/find/results/actions.js';
import { find } from '#lib/components/find/state.svelte.js';
import { options } from '#lib/components/options/index.js';
import type { Found } from '#lib/match/index.js';
import { toast } from '#lib/state/index.js';
import { callsOf, fakeHost, fakeInput, pictureBytes } from '../fakes.js';

const copy: Found = {
	url: 'https://i.example.com/a.jpg',
	w: 1200,
	h: 800,
	bytes: 5,
	type: 'jpg',
	kind: 'same',
	d: 0,
	part: 0,
	from: 'Yandex',
	page: 'https://example.com/post',
	host: 'i.example.com',
	ratio: 2,
	thumb: ''
};
const name = 'finder-1200x800-i.example.com.jpg';

beforeEach(() => {
	localStorage.clear();
	options.load();
	find.clear();
	toast.close();
});
afterEach(() => {
	delete window.HUBW;
});

test('the desktop app downloads it with the page as referer; the toast says where', async () => {
	const call = fakeHost({ saveUrl: () => ({ path: '/home/u/Pictures/x.jpg', name: 'x.jpg' }) });
	await save(copy);
	expect(callsOf(call, 'saveUrl')).toEqual([
		{ url: copy.url, name, referer: 'https://example.com/post' }
	]);
	expect([find.saved[copy.url], toast.message]).toEqual([
		{ path: '/home/u/Pictures/x.jpg', name: 'x.jpg' },
		'Saved: x.jpg (/home/u/Pictures)'
	]);
});

test('when the site refuses the download, it is fetched as found and handed over', async () => {
	const bytes = pictureBytes({ w: 1, h: 1, scene: 1 });
	const call = fakeHost({
		saveUrl: () => ({ error: 'http-403' }),
		grab: () => ({ ok: true, status: 200, type: 'image/jpeg', url: copy.url, bytes }),
		saveData: () => ({ path: 'C:\\P\\y.jpg', name: 'y.jpg' })
	});
	await save(copy);
	expect(callsOf(call, 'grab')).toEqual([
		{ url: copy.url, max: 80e6, referer: 'https://example.com/post' }
	]);
	expect(callsOf(call, 'saveData')).toEqual([{ bytes, name }]);
	expect(toast.message).toBe('Saved: y.jpg (C:\\P)');
});

test('when nothing works it says so, and how to get it anyway', async () => {
	fakeHost({ saveUrl: () => ({ error: 'network' }), grab: () => ({ ok: false, status: 403 }) });
	await save(copy);
	expect([find.saved[copy.url], toast.message]).toEqual([
		undefined,
		"Couldn't save it: the site couldn't be reached. Use Open and save it from there."
	]);
});

test("the desktop app's write error is said", async () => {
	fakeHost({
		saveUrl: () => ({ error: 'network' }),
		grab: () => ({ ok: true, status: 200, type: 'image/jpeg', url: '', bytes: new Uint8Array(1) }),
		saveData: () => ({ error: 'write' })
	});
	await save(copy);
	expect(toast.message).toBe(
		"Couldn't save it: the file couldn't be written into the files folder. Use Open and save it from there."
	);
});

test('in a plain browser it says saving needs the app', async () => {
	await save(copy);
	expect(toast.message).toBe('Searching works in the Windows and Linux apps.');
});

test('Show in folder asks the desktop app; the order toggles and is kept', () => {
	const call = fakeHost();
	showSaved({ path: '/a/b.jpg', name: 'b.jpg' });
	expect(callsOf(call, 'showPath')).toEqual([{ path: '/a/b.jpg' }]);
	toggleSort();
	expect(options.current.sort).toBe('match');
	toggleSort();
	expect(options.current.sort).toBe('size');
});

test('a refusal keeps its status when fetching it again fails too', async () => {
	fakeHost({ saveUrl: () => ({ error: 'http-403' }), grab: () => ({ ok: false, status: 403 }) });
	await save(copy);
	expect(toast.message).toBe(
		"Couldn't save it: the site refused the download (error 403). Use Open and save it from there."
	);
});

test('an address the app refuses, or a file too big, is not fetched again', async () => {
	const call = fakeHost({ saveUrl: () => ({ error: 'too-big' }) });
	await save(copy);
	expect([callsOf(call, 'grab'), toast.message]).toEqual([
		[],
		"Couldn't save it: the file is bigger than 80 MB. Use Open and save it from there."
	]);
	fakeHost({ saveUrl: () => ({ error: 'bad-url' }) });
	await save(copy);
	expect(toast.message).toContain("its address isn't a public web address");
});

test('an answer naming no file is a failure', async () => {
	fakeHost({ saveUrl: () => ({}) });
	await save(copy);
	expect([find.saved[copy.url], toast.message]).toEqual([
		undefined,
		"Couldn't save it: the site refused the download. Use Open and save it from there."
	]);
});

test('a copy is saved once: not again while saving, nor once saved', async () => {
	const call = fakeHost({ saveUrl: () => ({ path: '/p/x.jpg', name: 'x.jpg' }) });
	const first = save(copy);
	expect(find.saving[copy.url]).toBe(true);
	await save(copy);
	await first;
	await save(copy);
	expect([callsOf(call, 'saveUrl').length, find.saving[copy.url]]).toEqual([1, undefined]);
});

test("a save ending after the picture changed does not mark the new picture's copies", async () => {
	let answer: (v: unknown) => void = () => undefined;
	const call = fakeHost();
	call.mockImplementation(
		() =>
			new Promise<unknown>((resolve) => {
				answer = resolve;
			})
	);
	find.setInput(fakeInput({ w: 10, h: 10, scene: 1 }));
	const saving = save(copy);
	find.setInput(fakeInput({ w: 20, h: 20, scene: 2 }));
	answer({ path: '/p/x.jpg', name: 'x.jpg' });
	await saving;
	expect([find.saved[copy.url], toast.message]).toEqual([undefined, 'Saved: x.jpg (/p)']);
});
