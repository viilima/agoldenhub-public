// The desktop app's answers the Find tab uses, narrowed from `unknown` (docs/host-bridge.md), and `grab`, which never
// rejects: a failed fetch is an answer like any other.
import { asNumber, asString, asStrings, isRecord } from '@agoldenhub/types';
import { call } from '#lib/bridge.js';
import type { SavedFile } from './types.js';

interface GrabbedHead {
	readonly status: number;
	/** content type without parameters, lower case */
	readonly type: string;
	/** the address after redirects ('' when not said) */
	readonly url: string;
}
/** A fetched picture or page, or why not. */
export type Grabbed =
	| (GrabbedHead & { readonly ok: true; readonly bytes: Uint8Array<ArrayBuffer> })
	| (GrabbedHead & { readonly ok: false });

const FAILED: Grabbed = { ok: false, status: 0, type: '', url: '' };

export function grabbedOf(v: unknown): Grabbed {
	if (!isRecord(v)) return FAILED;
	const head = {
		status: asNumber(v.status),
		type: asString(v.type).toLowerCase(),
		url: asString(v.url)
	};
	const b = v.bytes;
	if (v.ok === true && b instanceof Uint8Array && b.buffer instanceof ArrayBuffer) {
		return { ok: true, ...head, bytes: new Uint8Array(b.buffer, b.byteOffset, b.byteLength) };
	}
	return { ok: false, ...head };
}

export interface GrabArgs {
	readonly url: string;
	readonly max: number;
	/** the page the address was found on ('': none) */
	readonly referer?: string;
	readonly timeout?: number;
	readonly accept?: string;
	readonly cut?: boolean;
}

/** Fetches through the desktop app; never rejects (no host, a network error: a failed answer). */
export async function grab(args: GrabArgs): Promise<Grabbed> {
	const { referer, ...rest } = args;
	try {
		return grabbedOf(await call('grab', referer ? { ...rest, referer } : rest));
	} catch {
		return FAILED;
	}
}

/** What a search engine's results page gave. */
export interface EngineAnswer {
	readonly ok: boolean;
	/** every web address read off its results page */
	readonly urls: string[];
	/** it asks for a robot check */
	readonly blocked: boolean;
	readonly status: number;
}

export function engineAnswerOf(v: unknown): EngineAnswer {
	if (!isRecord(v)) return { ok: false, urls: [], blocked: false, status: 0 };
	return {
		ok: v.ok === true,
		urls: asStrings(v.urls),
		blocked: v.blocked === true,
		status: asNumber(v.status)
	};
}

/** `saveUrl` / `saveData`'s answer; null when it names no file (not saved). */
export function savedFileOf(v: unknown): SavedFile | null {
	const path = asString(isRecord(v) ? v.path : '');
	return path ? { path, name: asString(isRecord(v) ? v.name : '') } : null;
}

/** `clip`'s answer: a picture (a data: URL) or text, either '' when absent. */
export function clipOf(v: unknown): { image: string; text: string } {
	const image = asString(isRecord(v) ? v.image : '');
	return {
		image: image.startsWith('data:image/') ? image : '',
		text: asString(isRecord(v) ? v.text : '')
	};
}
