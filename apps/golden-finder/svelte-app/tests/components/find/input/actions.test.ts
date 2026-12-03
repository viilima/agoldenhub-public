import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
	dropped,
	pasteButton,
	pasted,
	setInput,
	setInputFromLink,
	type Transfer
} from '#lib/components/find/input/actions.js';
import { pictures } from '#lib/components/find/picture.js';
import { stop } from '#lib/components/find/search/actions.js';
import { find } from '#lib/components/find/state.svelte.js';
import { options } from '#lib/components/options/index.js';
import { tabs, toast } from '#lib/state/index.js';
import {
	callsOf,
	fakeHost,
	grabbedPage,
	grabbedPicture,
	openFake,
	pictureFile,
	released,
	specText
} from '../fakes.js';

const spec = { w: 640, h: 480, scene: 1 };

/** a clipboard or drop holding these files and texts */
const transfer = (files: File[], text: Record<string, string> = {}): Transfer => ({
	files,
	getData: (type: string) => text[type] ?? ''
});

beforeEach(() => {
	localStorage.clear();
	options.load();
	find.clear();
	toast.close();
	pictures.open = openFake;
	released.count = 0;
	vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => {
	stop();
	delete window.HUBW;
	vi.unstubAllGlobals();
});

describe('setInput', () => {
	test('a picture becomes the one looked up: its size, name, the JPEG sent, released once', async () => {
		await setInput(pictureFile(spec), { name: 'a.jpg' });
		expect(find.input).toEqual(
			expect.objectContaining({ w: 640, h: 480, name: 'a.jpg', url: '', b64: btoa('1@1400') })
		);
		expect(released.count).toBe(1);
	});

	test('a file that is no picture, or one too small, is refused with the words to show', async () => {
		await expect(setInput(new Blob(['nope']))).rejects.toThrow(
			"That file isn't a picture this app can open."
		);
		await expect(setInput(pictureFile({ w: 20, h: 400, scene: 1 }))).rejects.toThrow(
			'That picture is too small to look up.'
		);
		expect([find.input, released.count]).toEqual([null, 1]);
	});

	test('a picture the canvas makes no JPEG of is refused, not sent empty', async () => {
		await expect(setInput(pictureFile({ ...spec, noJpeg: true }))).rejects.toThrow(
			"That picture couldn't be prepared for the search engines."
		);
		expect(find.input).toBe(null);
	});

	test('with "Start searching right away" on, the search starts', async () => {
		fakeHost({ engineSearch: () => ({ ok: true, urls: [] }) });
		options.set('auto', true);
		options.setEngine('google', true);
		await setInput(pictureFile(spec));
		expect(find.run).not.toBe(null);
	});
});

describe('setInputFromLink', () => {
	test('text without a link is refused', async () => {
		await expect(setInputFromLink('hello')).rejects.toThrow("That doesn't look like a link.");
	});

	test("a picture's address: it is fetched and kept with its address", async () => {
		const url = 'https://cdn.example.com/p/photo.jpg';
		fakeHost({ grab: (a) => (a.url === url ? grabbedPicture(spec, url) : { ok: false }) });
		await setInputFromLink(`look ${url}`);
		expect(find.input).toEqual(expect.objectContaining({ url, page: '', name: 'photo.jpg' }));
	});

	test("a page's address: the first big enough picture on it is taken", async () => {
		const page = 'https://example.com/post/1';
		const tiny = 'https://cdn.example.com/tiny.jpg';
		const good = 'https://cdn.example.com/good.jpg';
		const call = fakeHost({
			grab: (a) =>
				a.url === page
					? grabbedPage(`<meta property="og:image" content="${tiny}"><img src="${good}">`, page)
					: a.url === tiny
						? grabbedPicture({ w: 150, h: 150, scene: 2 }, tiny)
						: a.url === good
							? grabbedPicture(spec, good)
							: { ok: false }
		});
		await setInputFromLink(page);
		expect(find.input).toEqual(expect.objectContaining({ url: good, page }));
		expect(callsOf(call, 'grab').at(-1)).toEqual(expect.objectContaining({ referer: page }));
	});

	test('a slow link answering after a drop leaves the dropped picture, and starts no search for it', async () => {
		const url = 'https://cdn.example.com/slow.jpg';
		let answer: (v: unknown) => void = () => undefined;
		const call = fakeHost({ engineSearch: () => ({ ok: true, urls: [] }) });
		call.mockImplementation((name: string) =>
			name === 'grab'
				? new Promise<unknown>((resolve) => {
						answer = resolve;
					})
				: Promise.resolve({})
		);
		options.set('auto', true);
		options.setEngine('google', true);
		const slow = setInputFromLink(url);
		expect(find.loading).toBe(true);
		await dropped(transfer([pictureFile({ w: 800, h: 800, scene: 2 }, 'dropped.png')]));
		const run = find.run;
		answer(grabbedPicture(spec, url));
		await slow;
		expect([find.input?.name, find.run, find.loading]).toEqual(['dropped.png', run, false]);
	});

	test('a link loads: loading meanwhile, not after', async () => {
		const url = 'https://cdn.example.com/x.jpg';
		fakeHost({ grab: () => grabbedPicture(spec, url) });
		const loading = setInputFromLink(url);
		expect(find.loading).toBe(true);
		await loading;
		expect(find.loading).toBe(false);
		fakeHost({ grab: () => ({ ok: false }) });
		await expect(setInputFromLink(url)).rejects.toThrow();
		expect(find.loading).toBe(false);
	});

	test('a link with no picture behind it says to save and drop it instead', async () => {
		fakeHost({ grab: () => ({ ok: false, error: 'network' }) });
		await expect(setInputFromLink('https://example.com/x')).rejects.toThrow(
			'No picture could be read from that link. Save the picture and drop it here instead.'
		);
		expect(toast.shown).toBe(false);
	});
});

describe('Paste', () => {
	test("the desktop app's clipboard picture", async () => {
		fakeHost({ clip: () => ({ image: `data:image/png;base64,${btoa(specText(spec))}` }) });
		await pasteButton();
		expect(find.input).toEqual(expect.objectContaining({ w: 640, name: 'pasted.png' }));
	});

	test("the desktop app's clipboard link", async () => {
		const url = 'https://cdn.example.com/x.jpg';
		fakeHost({ clip: () => ({ text: url }), grab: () => grabbedPicture(spec, url) });
		await pasteButton();
		expect(find.input?.url).toBe(url);
	});

	test('an empty clipboard says so in the toast', async () => {
		fakeHost({ clip: () => ({}) });
		await pasteButton();
		expect(toast.message).toBe('There is no picture or link on the clipboard.');
	});

	test("a plain browser reads the browser's clipboard; refused, it says there is nothing", async () => {
		const file = pictureFile(spec);
		vi.stubGlobal('navigator', {
			clipboard: {
				read: () =>
					Promise.resolve([{ types: ['image/png'], getType: () => Promise.resolve(file) }]),
				readText: () => Promise.resolve('')
			}
		});
		await pasteButton();
		expect(find.input?.w).toBe(640);
		vi.stubGlobal('navigator', { clipboard: { read: () => Promise.reject(new Error('no')) } });
		await pasteButton();
		expect(toast.message).toBe('There is no picture or link on the clipboard.');
	});
});

describe('paste and drop on the page', () => {
	test('a paste into a text field is left alone', () => {
		expect(pasted(transfer([pictureFile(spec)]), true)).toBe(null);
	});

	test('a pasted picture is taken, and Find is shown', async () => {
		tabs.show('set');
		await pasted(transfer([pictureFile(spec, '')]), false);
		expect([find.input?.name, tabs.current]).toEqual(['pasted.png', 'find']);
	});

	test('pasted text is taken only when it is just a link', async () => {
		expect(pasted(transfer([], { text: 'some words' }), false)).toBe(null);
		const url = 'https://cdn.example.com/x.jpg';
		fakeHost({ grab: () => grabbedPicture(spec, url) });
		await pasted(transfer([], { text: ` ${url} ` }), false);
		expect(find.input?.url).toBe(url);
	});

	test('a dropped file counts as a picture by its name too; a dropped link is followed', async () => {
		find.dragging = true;
		await dropped(transfer([pictureFile(spec, 'photo.webp', '')]));
		expect([find.input?.name, find.dragging]).toEqual(['photo.webp', false]);
		const url = 'https://cdn.example.com/y.jpg';
		fakeHost({ grab: () => grabbedPicture(spec, url) });
		await dropped(transfer([], { 'text/uri-list': url }));
		expect(find.input?.url).toBe(url);
	});

	test('a dropped file that is no picture shows why', async () => {
		await dropped(transfer([new File(['x'], 'x.png', { type: 'image/png' })]));
		expect(toast.message).toBe("That file isn't a picture this app can open.");
	});
});
