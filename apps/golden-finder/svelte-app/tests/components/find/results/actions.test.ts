import { afterEach, beforeEach, expect, test } from 'vitest';
import { save, showSaved, toggleSort } from '#lib/components/find/results/actions.js';
import { find } from '#lib/components/find/state.svelte.js';
import { options } from '#lib/components/options/index.js';
import type { Found } from '#lib/match/index.js';
import { toast } from '#lib/state/index.js';
import { callsOf, fakeHost, pictureBytes } from '../fakes.js';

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
		"Couldn't save it: the site refused the download. Use Open and save it from there."
	]);
});

test("the desktop app's write error is said", async () => {
	fakeHost({
		saveUrl: () => ({ error: 'network' }),
		grab: () => ({ ok: true, status: 200, type: 'image/jpeg', url: '', bytes: new Uint8Array(1) }),
		saveData: () => ({ error: 'write' })
	});
	await save(copy);
	expect(toast.message).toBe("Couldn't save it: write. Use Open and save it from there.");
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
