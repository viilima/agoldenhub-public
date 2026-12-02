/* Fetching for the page (grab): candidate pictures and the pages that hold them, which a page opened from disk can't
 * read itself (CORS). A normal browser's User-Agent, an optional Referer, a size cap, a time limit, and only public
 * http(s) addresses: every redirect is followed by hand and checked the same way. Node's fetch (the main process's
 * global), as the kit's download does. */
import { isRecord } from '../base/index.js';
import { publicUrl } from './address.js';
import { resolvesPublic } from './resolve.js';

/** a current Chrome on Windows: some picture hosts and engines answer a script-like agent differently */
export const UA =
	'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
/** the most any fetch keeps or saves (80 MB) */
export const MAX_BYTES = 80_000_000;
/** grab's size cap and time limit when the page names none, and the longest time it may ask for */
export const DEFAULT_MAX = 30_000_000;
export const DEFAULT_TIMEOUT = 20_000;
export const MAX_TIMEOUT = 60_000;
/** redirects followed before giving up */
export const MAX_HOPS = 5;
const DEFAULT_ACCEPT = 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8';

/** `v` when it is a positive number (at most `max`), otherwise `fallback` */
export const within = (v: number | undefined, fallback: number, max: number): number =>
	v !== undefined && Number.isFinite(v) && v > 0 ? Math.min(v, max) : fallback;

/** the request headers every fetch sends: the browser's agent, `accept`, and `referer` when it is public */
export function browserHeaders(accept: string, referer: string): Record<string, string> {
	const headers: Record<string, string> = {
		'User-Agent': UA,
		Accept: accept || DEFAULT_ACCEPT,
		'Accept-Language': 'en-US,en;q=0.9'
	};
	if (referer && publicUrl(referer)) headers['Referer'] = referer;
	return headers;
}

export type Reached = { res: Response; url: string } | { error: 'bad-url' | 'network' };

/**
 * Fetches `url`, following up to MAX_HOPS redirects by hand, each one checked with publicUrl before it is asked
 * (a public address that redirects to 192.168.1.1, or a name that resolves to it, gets `bad-url`). Rejects as fetch does (network, abort).
 */
export async function fetchPublic(
	url: string,
	headers: Record<string, string>,
	signal: AbortSignal
): Promise<Reached> {
	let at = url;
	for (let hop = 0; hop <= MAX_HOPS; hop++) {
		if (!publicUrl(at) || !(await resolvesPublic(new URL(at).hostname)))
			return { error: 'bad-url' };
		const res = await fetch(at, { headers, signal, redirect: 'manual', credentials: 'omit' });
		const location = res.headers.get('location');
		if (res.status < 300 || res.status >= 400 || res.status === 304 || !location)
			return { res, url: at };
		await res.body?.cancel().catch(() => {});
		try {
			at = new URL(location, at).href;
		} catch {
			return { error: 'bad-url' };
		}
	}
	return { error: 'network' };
}

/** the content type without its parameters, lower case ('' when there is none) */
export const mediaType = (v: string | null): string =>
	(v ?? '').split(';')[0]?.trim().toLowerCase() ?? '';

/** what a body reader needs to offer (a Response body's reader is one) */
export interface ChunkReader {
	read(): Promise<unknown>;
	cancel(): Promise<void>;
}

/** the next piece of a body, null at its end (a piece that isn't bytes ends it too) */
export async function nextChunk(reader: ChunkReader): Promise<Uint8Array | null> {
	const r = await reader.read();
	if (!isRecord(r) || r['done'] === true) return null;
	const value = r['value'];
	return value instanceof Uint8Array ? value : null;
}

/** reads the body, at most `max` bytes: `over` once more arrived (the rest is not read) */
export async function readCapped(
	res: Response,
	max: number
): Promise<{ bytes: Uint8Array; over: boolean }> {
	const parts: Uint8Array[] = [];
	let got = 0,
		over = false;
	const reader = res.body?.getReader();
	if (reader) {
		for (;;) {
			const value = await nextChunk(reader);
			if (!value) break;
			parts.push(value);
			got += value.length;
			if (got > max) {
				over = true;
				await reader.cancel().catch(() => {});
				break;
			}
		}
	}
	const all = Buffer.concat(parts);
	return { bytes: new Uint8Array(all.subarray(0, Math.min(all.length, max))), over };
}

export interface GrabOptions {
	/** bytes; at most MAX_BYTES */
	max?: number | undefined;
	/** ms; at most MAX_TIMEOUT */
	timeout?: number | undefined;
	referer?: string;
	accept?: string;
	/** keep the first `max` bytes instead of failing */
	cut?: boolean;
}

export type GrabError = 'bad-url' | 'too-big' | 'timeout' | 'network';
export type GrabAnswer =
	| { ok: true; status: number; type: string; url: string; bytes: Uint8Array }
	| { ok: false; status?: number; type?: string; url?: string; error?: GrabError };

/** grab: fetches `url` for the page (the answers: host-bridge.md) */
export async function grab(url: string, opts: GrabOptions = {}): Promise<GrabAnswer> {
	if (!publicUrl(url)) return { ok: false, error: 'bad-url' };
	const max = within(opts.max, DEFAULT_MAX, MAX_BYTES);
	const stop = new AbortController();
	const timer = setTimeout(
		() => {
			stop.abort();
		},
		within(opts.timeout, DEFAULT_TIMEOUT, MAX_TIMEOUT)
	);
	try {
		const reached = await fetchPublic(
			url,
			browserHeaders(opts.accept ?? '', opts.referer ?? ''),
			stop.signal
		);
		if ('error' in reached) return { ok: false, error: reached.error };
		const { res } = reached;
		const meta = {
			status: res.status,
			type: mediaType(res.headers.get('content-type')),
			url: reached.url
		};
		if (!res.ok) {
			await res.body?.cancel().catch(() => {});
			return { ok: false, ...meta };
		}
		const len = Number(res.headers.get('content-length')) || 0;
		if (len > max && !opts.cut) {
			await res.body?.cancel().catch(() => {});
			return { ok: false, error: 'too-big', ...meta };
		}
		const body = await readCapped(res, max);
		if (body.over && !opts.cut) return { ok: false, error: 'too-big', ...meta };
		return { ok: true, ...meta, bytes: body.bytes };
	} catch {
		return { ok: false, error: stop.signal.aborted ? 'timeout' : 'network' };
	} finally {
		clearTimeout(timer);
	}
}
