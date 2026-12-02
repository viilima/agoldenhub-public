// Taking in a picture: a chosen file, Paste, a paste anywhere on the page, a drop, or a link (the picture's own, a
// bigger version of it, or a page that shows it). A new picture ends the running search; with "Start searching right
// away" on, the next one starts.
import { errorMessage } from '@agoldenhub/types';
import { pageImages, upgrades } from '#lib/addresses/index.js';
import { call, hasHost } from '#lib/bridge.js';
import { options } from '#lib/components/options/index.js';
import { fingerprintOf, THUMB_LONG_SIDE, THUMB_QUALITY } from '#lib/match/index.js';
import { tabs, toast } from '#lib/state/index.js';
import { clipOf, grab, type Grabbed } from '../answers.js';
import { type Opened, pictures } from '../picture.js';
import { start, stop } from '../search/actions.js';
import { find } from '../state.svelte.js';
import {
	ERROR_MS,
	HAS_LINK,
	LINK_GRAB_MAX,
	LINK_HTML_MAX,
	LINK_PAGE_PICTURES,
	OPENING_MS,
	PASTED_NAME,
	SEND_LONG,
	SEND_QUALITY,
	SMALL_LONG
} from './data.js';
import {
	bigEnoughOnPage,
	bigEnoughToLookUp,
	dataUrlBytes,
	linkAnswerKind,
	linkIn,
	nameOfUrl,
	pastedLink,
	pictureFileOf
} from './model.js';
import { texts } from './texts.js';

/** Runs a user's action; what goes wrong shows in the toast. */
export async function guarded(action: () => Promise<void>): Promise<void> {
	try {
		await action();
	} catch (e) {
		toast.close();
		toast.show(errorMessage(e), ERROR_MS);
	}
}

/** Where a picture came from (all '' for a file). */
export interface Origin {
	readonly url?: string;
	readonly page?: string;
	readonly name?: string;
}

/** Reads a picture and makes it the one looked up; rejects (with the words to show) when it can't be. `load`: its
 *  number (find.beginLoad); a picture overtaken by a newer one while it was read is dropped quietly. */
export async function setInput(
	blob: Blob,
	origin: Origin = {},
	load = find.beginLoad()
): Promise<void> {
	let pic: Opened;
	try {
		pic = await pictures.open(blob);
	} catch {
		if (!find.isLoad(load)) return;
		throw new Error(texts.notPicture);
	}
	try {
		if (!find.isLoad(load)) return;
		if (!bigEnoughToLookUp(pic.w, pic.h)) throw new Error(texts.tooSmall);
		const fp = fingerprintOf(pic.mini());
		const send = pic.jpeg(SEND_LONG, SEND_QUALITY).split(',')[1] ?? '';
		if (!send) throw new Error(texts.notPrepared);
		stop();
		find.setInput({
			w: pic.w,
			h: pic.h,
			fp,
			thumb: pic.jpeg(THUMB_LONG_SIDE, THUMB_QUALITY),
			small: pic.jpeg(SMALL_LONG, THUMB_QUALITY),
			b64: send,
			url: origin.url ?? '',
			page: origin.page ?? '',
			name: origin.name ?? '',
			bytes: blob.size
		});
	} finally {
		pic.release();
	}
	if (options.current.auto) start();
}

const blobOf = (g: Grabbed & { ok: true }): Blob =>
	new Blob([g.bytes], { type: g.type || 'image/jpeg' });

/** Is this fetched picture at least LINK_MIN_PX on each side? */
async function bigOnPage(g: Grabbed & { ok: true }): Promise<boolean> {
	try {
		const pic = await pictures.open(blobOf(g));
		pic.release();
		return bigEnoughOnPage(pic.w, pic.h);
	} catch {
		return false;
	}
}

/** The picture behind a link: a known bigger version of the address first, else the address; when it is a page, the
 *  first big enough picture on it. Stops (null) once load `load` is overtaken. */
async function pictureAt(
	link: string,
	load: number
): Promise<{ g: Grabbed & { ok: true }; url: string; page: string } | null> {
	for (const v of upgrades(link)) {
		const r = await grab({ url: v, max: LINK_GRAB_MAX });
		if (!find.isLoad(load)) return null;
		const kind = linkAnswerKind(r, v, link);
		if (r.ok && kind === 'picture') return { g: r, url: r.url || v, page: '' };
		if (r.ok && kind === 'page') {
			const page = r.url || link;
			const html = new TextDecoder().decode(r.bytes.subarray(0, LINK_HTML_MAX));
			for (const c of pageImages(html, page, LINK_PAGE_PICTURES)) {
				const g = await grab({ url: c.url, max: LINK_GRAB_MAX, referer: page });
				if (!find.isLoad(load)) return null;
				if (g.ok && g.type.startsWith('image/') && (await bigOnPage(g))) {
					return { g, url: g.url || c.url, page };
				}
			}
		}
	}
	return null;
}

/** Takes the picture a link points to (or shows). A picture brought in meanwhile wins: this one is then dropped. */
export async function setInputFromLink(text: string): Promise<void> {
	const link = linkIn(text);
	if (!link) throw new Error(texts.notLink);
	const load = find.beginLinkLoad();
	try {
		toast.show(texts.opening, OPENING_MS);
		const found = await pictureAt(link, load);
		if (!find.isLoad(load)) return;
		toast.close();
		if (!found) throw new Error(texts.noPictureAtLink);
		const origin = { url: found.url, page: found.page, name: nameOfUrl(found.url) };
		await setInput(blobOf(found.g), origin, load);
	} finally {
		find.endLinkLoad(load);
	}
}

/** The chosen file (from Choose a picture). */
export function chooseFile(file: File | undefined): Promise<void> {
	return guarded(async () => {
		if (file) await setInput(file, { name: file.name });
	});
}

/** The link field's Find (or Enter); nothing while a link loads. */
export function goLink(): Promise<void> {
	if (find.loading) return Promise.resolve();
	return guarded(() => setInputFromLink(find.link));
}

/** The browser's clipboard (a plain browser): its picture, else its text ('' when it can't be read). */
async function browserClipboard(): Promise<Blob | string> {
	try {
		for (const item of await navigator.clipboard.read()) {
			const type = item.types.find((t) => t.startsWith('image/'));
			if (type) return await item.getType(type);
		}
		return await navigator.clipboard.readText();
	} catch {
		return '';
	}
}

/** Paste: a picture or a link from the clipboard (the desktop app's, else the browser's). */
export function pasteButton(): Promise<void> {
	return guarded(async () => {
		if (hasHost()) {
			const clip = clipOf(await call('clip'));
			const image = dataUrlBytes(clip.image);
			if (image)
				return setInput(new Blob([image.bytes], { type: image.type }), { name: PASTED_NAME });
			if (HAS_LINK.test(clip.text)) return setInputFromLink(clip.text);
			throw new Error(texts.emptyClipboard);
		}
		const clip = await browserClipboard();
		if (clip instanceof Blob) return setInput(clip, { name: PASTED_NAME });
		if (HAS_LINK.test(clip)) return setInputFromLink(clip);
		throw new Error(texts.emptyClipboard);
	});
}

/** What a paste or a drop carries (a DataTransfer). */
export interface Transfer {
	readonly files: Iterable<File>;
	getData(type: string): string;
}

/** A paste anywhere on the page but in a text field: a picture, or a text that is only a link. */
export function pasted(data: Transfer | null, inField: boolean): Promise<void> | null {
	if (inField || !data) return null;
	const file = pictureFileOf(data.files, false);
	if (file) {
		tabs.show('find');
		return guarded(() => setInput(file, { name: file.name || PASTED_NAME }));
	}
	const link = pastedLink(data.getData('text'));
	if (!link) return null;
	tabs.show('find');
	return guarded(() => setInputFromLink(link));
}

/** A drop anywhere on the page: a picture file, else a dragged link. */
export function dropped(data: Transfer | null): Promise<void> {
	find.dragging = false;
	tabs.show('find');
	return guarded(async () => {
		if (!data) return;
		const file = pictureFileOf(data.files, true);
		if (file) return setInput(file, { name: file.name });
		const link = data.getData('text/uri-list') || data.getData('text/plain');
		if (link) return setInputFromLink(link);
	});
}
