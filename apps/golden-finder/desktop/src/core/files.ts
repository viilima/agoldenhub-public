/* Saving copies into the files folder (filesDir()): a picture the page already has (saveData) or one fetched from the web
 * (saveUrl). A name is made safe and never written over a file that is there: "name (2).jpg". A download goes to
 * "<name>.part" first and is renamed when whole, so a half-downloaded picture never carries the real name. */
import fs, { type FileHandle } from 'node:fs/promises';
import path from 'node:path';
import { errorCode } from '../base/index.js';
import { filesDir } from '../platform/index.js';
import { publicUrl } from './address.js';
import { browserHeaders, fetchPublic, MAX_BYTES, nextChunk } from './web.js';

/** nothing arrives for this long: the download stops ('network') */
export const IDLE_MS = 30_000;
/** Windows' device names, refused as a file name whatever the extension */
const DEVICE = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i;

/** a character Windows refuses in a file name (or a folder separator, or a control character) */
const refused = (c: string): boolean => {
	const code = c.charCodeAt(0);
	return code < 32 || code === 127 || '\\/:*?"<>|'.includes(c);
};

/**
 * A name that can only be a file directly inside a folder, on Windows and Linux: no folder separators, no characters
 * Windows refuses, no control characters, no "." or "..", no trailing dots or spaces, no device name; at most 200
 * bytes of UTF-8, cut between characters (the end kept, with its extension). '' and what's left of nothing becomes "file".
 */
/** room for " (99)" and ".part" under Linux's 255 bytes per name */
export const MAX_NAME_BYTES = 200;

/** the last characters (whole code points) of `chars` that fit in `max` bytes of UTF-8 */
function lastBytes(chars: string[], max: number): string {
	let bytes = 0,
		from = chars.length;
	while (from > 0) {
		const b = Buffer.byteLength(chars[from - 1] ?? '');
		if (bytes + b > max) break;
		bytes += b;
		from--;
	}
	return chars.slice(from).join('');
}

export function safeName(name: string): string {
	let n = lastBytes(
		Array.from(name, (c) => (refused(c) ? '_' : c)),
		MAX_NAME_BYTES
	)
		.replace(/[. ]+$/, '')
		.trim();
	if (/^\.*$/.test(n)) n = 'file';
	if (DEVICE.test(n)) n = `_${n}`;
	return n;
}

/** "name (2).jpg" for the second try at "name.jpg" ("a.tar.gz" → "a (2).tar.gz") */
export function numbered(name: string, i: number): string {
	if (i < 2) return name;
	const m = /^(.*?)((?:\.tar)?\.[^.]+)?$/.exec(name);
	const stem = m?.[1] || name,
		ext = m?.[2] ?? '';
	return `${stem} (${i})${ext}`;
}

/**
 * Makes a new, empty file for `name` in `dir` (made if missing): the first of "name", "name (2)"… that isn't there.
 * Exclusive create, so two saves at once never get the same file and nothing there is written over.
 */
export async function claimName(
	dir: string,
	name: string
): Promise<{ file: string; fh: FileHandle }> {
	await fs.mkdir(dir, { recursive: true });
	const safe = safeName(name);
	for (let i = 1; i < 10_000; i++) {
		const file = path.join(dir, numbered(safe, i));
		try {
			return { file, fh: await fs.open(file, 'wx') };
		} catch (e) {
			if (errorCode(e) !== 'EEXIST') throw e;
		}
	}
	throw new Error('no free name');
}

export type SaveAnswer =
	| { path: string; name: string }
	| { error: 'bad-url' | 'network' | 'too-big' | 'write' | `http-${number}` };

/** saveData: writes `bytes` as a new file in the files folder */
export async function saveData(bytes: Uint8Array, name: string): Promise<SaveAnswer> {
	let file = '';
	try {
		const got = await claimName(filesDir(), name);
		file = got.file;
		try {
			await got.fh.writeFile(bytes);
		} finally {
			await got.fh.close();
		}
		return { path: file, name: path.basename(file) };
	} catch {
		if (file) await fs.rm(file, { force: true }).catch(() => {});
		return { error: 'write' };
	}
}

/** writes all of `data` at the end of the open file (a write may take only part of it) */
async function writeAll(fh: FileHandle, data: Uint8Array): Promise<void> {
	let done = 0;
	while (done < data.length) {
		const { bytesWritten } = await fh.write(data, done, data.length - done, null);
		if (bytesWritten <= 0) throw new Error('nothing written');
		done += bytesWritten;
	}
}

/** a failure on the network side (what fetching or reading the body threw) */
class NetworkError extends Error {}
/** more than MAX_BYTES arrived */
class TooBig extends Error {}

/** streams the body into `fh`; rejects with NetworkError, TooBig, or the write's own error */
async function bodyInto(res: Response, fh: FileHandle, alive: () => void): Promise<void> {
	const reader = res.body?.getReader();
	if (!reader) return;
	let got = 0;
	for (;;) {
		let chunk: Uint8Array | null;
		try {
			chunk = await nextChunk(reader);
		} catch (e) {
			throw new NetworkError('read', { cause: e });
		}
		if (!chunk) return;
		alive();
		got += chunk.length;
		if (got > MAX_BYTES) {
			await reader.cancel().catch(() => {});
			throw new TooBig('too big');
		}
		await writeAll(fh, chunk);
	}
}

/**
 * saveUrl: downloads `url` (public only, also after redirects; the browser's agent and a public `referer`) into a new
 * file in the files folder. At most MAX_BYTES; stops when nothing arrives for IDLE_MS. The name is claimed first (an
 * empty file), the bytes go to "<file>.part", renamed over the claimed name when whole; both are removed on failure.
 */
export async function saveUrl(url: string, name: string, referer: string): Promise<SaveAnswer> {
	if (!publicUrl(url)) return { error: 'bad-url' };
	const stop = new AbortController();
	let idle: ReturnType<typeof setTimeout> | undefined;
	const alive = (): void => {
		clearTimeout(idle);
		idle = setTimeout(() => {
			stop.abort();
		}, IDLE_MS);
	};
	let file = '',
		part = '';
	try {
		alive();
		let res: Response;
		try {
			const reached = await fetchPublic(url, browserHeaders('', referer), stop.signal);
			if ('error' in reached) return { error: reached.error };
			res = reached.res;
		} catch {
			return { error: 'network' };
		}
		if (!res.ok) {
			await res.body?.cancel().catch(() => {});
			return { error: `http-${res.status}` };
		}
		if ((Number(res.headers.get('content-length')) || 0) > MAX_BYTES) {
			await res.body?.cancel().catch(() => {});
			return { error: 'too-big' };
		}
		try {
			const claimed = await claimName(filesDir(), name);
			file = claimed.file;
			await claimed.fh.close();
		} catch {
			await res.body?.cancel().catch(() => {});
			return { error: 'write' };
		}
		// claimed like the file: a .part already there (another program's unfinished download) is never ours to remove
		const tmp = `${file}.part`;
		const fh = await fs.open(tmp, 'wx');
		part = tmp;
		try {
			await bodyInto(res, fh, alive);
		} finally {
			await fh.close();
		}
		await fs.rename(part, file);
		return { path: file, name: path.basename(file) };
	} catch (e) {
		if (part) await fs.rm(part, { force: true }).catch(() => {});
		if (file) await fs.rm(file, { force: true }).catch(() => {});
		if (e instanceof TooBig) return { error: 'too-big' };
		if (e instanceof NetworkError || stop.signal.aborted) return { error: 'network' };
		return { error: 'write' };
	} finally {
		clearTimeout(idle);
	}
}

/**
 * Is `p` a path inside `dir` (not `dir` itself)? Compared as resolved paths, so "/x/Files2/a" is not inside "/x/Files"
 * and "/x/Files/../y" is not either.
 */
export function insideDir(dir: string, p: string): boolean {
	if (!p) return false;
	const rel = path.relative(path.resolve(dir), path.resolve(p));
	return !!rel && rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}
