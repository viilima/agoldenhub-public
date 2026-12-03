// Fakes for the Find tab: pictures without a canvas (a "picture file" is JSON saying its size and which scene it shows;
// its fingerprint is real, drawn from the seeded scenes of tests/match/fixtures.ts) and the desktop app on window.HUBW.
import { asNumber, isRecord } from '@agoldenhub/types';
import { vi } from 'vitest';
import type { Opened } from '#lib/components/find/picture.js';
import type { Input } from '#lib/components/find/types.js';
import { fingerprintOf, MINI_LONG_SIDE, miniFrom } from '#lib/match/index.js';
import { blobs, draw } from '../../match/fixtures.js';

export interface FakeSpec {
	readonly w: number;
	readonly h: number;
	/** which scene it shows (same number: the same picture) */
	readonly scene: number;
	/** the enlarged check says it is blown up */
	readonly soft?: boolean;
	/** the canvas refuses to make a JPEG of it */
	readonly noJpeg?: boolean;
}

export const specText = (spec: FakeSpec): string => JSON.stringify(spec);
/** bytes of this page's own Uint8Array (jsdom's TextEncoder answers with another realm's, which the page refuses) */
export const textBytes = (text: string): Uint8Array<ArrayBuffer> =>
	new Uint8Array(new TextEncoder().encode(text));
export const pictureBytes = (spec: FakeSpec): Uint8Array<ArrayBuffer> => textBytes(specText(spec));
export const pictureFile = (spec: FakeSpec, name = 'a.jpg', type = 'image/jpeg'): File =>
	new File([specText(spec)], name, { type });

function miniOfSpec(spec: FakeSpec) {
	const k = MINI_LONG_SIDE / Math.max(spec.w, spec.h);
	const w = Math.max(1, Math.round(spec.w * k));
	const h = Math.max(1, Math.round(spec.h * k));
	return miniFrom(draw(blobs(spec.scene), w, h));
}

const readText = (blob: Blob): Promise<string> =>
	new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => {
			resolve(typeof reader.result === 'string' ? reader.result : '');
		};
		reader.onerror = () => {
			reject(new Error('unreadable'));
		};
		reader.readAsText(blob);
	});

/** pictures released so far (each open must be released once) */
export const released = { count: 0 };

/** `pictures.open` for tests: rejects what isn't a fake picture. */
export async function openFake(blob: Blob): Promise<Opened> {
	let spec: unknown;
	try {
		spec = JSON.parse(await readText(blob));
	} catch {
		throw new Error('not a picture');
	}
	if (!isRecord(spec)) throw new Error('not a picture');
	const s: FakeSpec = {
		w: asNumber(spec.w),
		h: asNumber(spec.h),
		scene: asNumber(spec.scene),
		soft: spec.soft === true,
		noJpeg: spec.noJpeg === true
	};
	return {
		w: s.w,
		h: s.h,
		mini: () => miniOfSpec(s),
		jpeg: (long) => (s.noJpeg ? '' : `data:image/jpeg;base64,${btoa(`${s.scene}@${long}`)}`),
		enlarged: () => (s.soft ? { e1: 0.2, fall: 0.2, soft: true } : { e1: 2, fall: 2, soft: false }),
		release: () => {
			released.count++;
		}
	};
}

/** An input as setInput makes it, without going through it. */
export function fakeInput(spec: FakeSpec, more: Partial<Input> = {}): Input {
	return {
		w: spec.w,
		h: spec.h,
		fp: fingerprintOf(miniOfSpec(spec)),
		thumb: 'data:image/jpeg;base64,dA==',
		small: 'data:image/jpeg;base64,cw==',
		b64: 'QUJD',
		url: '',
		page: '',
		name: 'mine.jpg',
		bytes: 1000,
		...more
	};
}

/** A fetched picture, as `grab` answers. */
export const grabbedPicture = (spec: FakeSpec, url: string, type = 'image/jpeg') => ({
	ok: true,
	status: 200,
	type,
	url,
	bytes: pictureBytes(spec)
});

/** A fetched page. */
export const grabbedPage = (html: string, url: string) => ({
	ok: true,
	status: 200,
	type: 'text/html',
	url,
	bytes: textBytes(html)
});

type Handler = (args: Record<string, unknown>) => unknown;

/** Puts a fake desktop app on window.HUBW: each call answers through its handler ({} when none). */
export function fakeHost(handlers: Partial<Record<string, Handler>> = {}) {
	const call = vi.fn((name: string, args: Record<string, unknown>): Promise<unknown> =>
		Promise.resolve(handlers[name]?.(args) ?? {})
	);
	window.HUBW = { call };
	return call;
}

/** The arguments of every call of `name`. */
export const callsOf = (call: ReturnType<typeof fakeHost>, name: string) =>
	call.mock.calls.filter(([n]) => n === name).map(([, args]) => args);
