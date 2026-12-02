// Taking in a picture, pure: which dropped or pasted file is a picture, which text is a link, a pasted picture's
// bytes, what a fetched link turned out to be, and the line under the picture.
import { looksImage } from '#lib/addresses/index.js';
import { fmtMP, fmtSize, type SizeUnits } from '#lib/match/index.js';
import type { Input } from '../types.js';
import {
	LINK_IN_TEXT,
	LINK_TAIL,
	LINK_MIN_PX,
	MIN_INPUT_PX,
	NAME_SHOWN_MAX,
	ONLY_LINK,
	PICTURE_NAME
} from './data.js';

/** The first picture among files: by its type, or (`byName`, for drops) by its name. */
export function pictureFileOf<F extends { type: string; name: string }>(
	files: Iterable<F>,
	byName: boolean
): F | null {
	for (const f of files) {
		if (f.type.startsWith('image/') || (byName && PICTURE_NAME.test(f.name))) return f;
	}
	return null;
}

/** The first web address in a text (without the punctuation of the sentence around it), or null. */
export const linkIn = (text: string): string | null =>
	LINK_IN_TEXT.exec(text)?.[0].replace(LINK_TAIL, '') ?? null;

/** A pasted text taken as a link: only when it is nothing but one. */
export const pastedLink = (text: string): string | null =>
	ONLY_LINK.test(text.trim()) ? text.trim() : null;

/** The bytes and type of a `data:<type>;base64,…` picture, or null. */
export function dataUrlBytes(url: string): { type: string; bytes: Uint8Array<ArrayBuffer> } | null {
	const m = /^data:(image\/[\w.+-]+);base64,([A-Za-z0-9+/=\s]*)$/.exec(url);
	if (!m?.[1]) return null;
	try {
		const bin = atob(m[2] ?? '');
		const bytes = new Uint8Array(bin.length);
		for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
		return { type: m[1], bytes };
	} catch {
		return null;
	}
}

/** Big enough to be looked up? */
export const bigEnoughToLookUp = (w: number, h: number): boolean =>
	w >= MIN_INPUT_PX && h >= MIN_INPUT_PX;

/** Is a picture found on a linked page big enough to be the one meant? */
export const bigEnoughOnPage = (w: number, h: number): boolean =>
	w >= LINK_MIN_PX && h >= LINK_MIN_PX;

/** What a fetched address is: the picture, a page to look in (only the address the user gave), or neither. */
export function linkAnswerKind(
	answer: { ok: boolean; type: string },
	address: string,
	given: string
): 'picture' | 'page' | null {
	if (!answer.ok) return null;
	const html = answer.type.includes('html');
	if (answer.type.startsWith('image/') || (looksImage(address) && !html)) return 'picture';
	return html && address === given ? 'page' : null;
}

/** A picture's file name from its address: the last part, without the query. */
export const nameOfUrl = (url: string): string => url.split('/').pop()?.split('?')[0] ?? '';

/** The line under the picture: megapixels · file size · where it came from (its site, or its file name). */
export function inputMeta(input: Input, host: string, units: SizeUnits): string {
	const where = input.url ? host : input.name.slice(0, NAME_SHOWN_MAX);
	return [fmtMP(input.w, input.h, units), fmtSize(input.bytes, units), where]
		.filter(Boolean)
		.join(' · ');
}
