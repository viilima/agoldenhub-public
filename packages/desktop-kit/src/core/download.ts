// Downloading a release file: progress in whole percents, redirects followed by hand (only to https, only to allowed
// hosts, without the first request's headers, which may carry a GitHub token), the bytes counted and hashed on the way
// in, and nothing left hanging when the network or the disk fails.
import { createHash, type Hash } from 'node:crypto';
import fs from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

/** the hosts a GitHub release download may come from: the API, then where it sends the file */
export const isGitHubHost = (host: string): boolean =>
	host === 'github.com' ||
	host.endsWith('.github.com') ||
	host === 'githubusercontent.com' ||
	host.endsWith('.githubusercontent.com');

/** the download isn't the file it should be (size or SHA-256), or there was nothing to check it against */
export class ChecksumError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'ChecksumError';
	}
}

/** where a redirect points, resolved against the URL that answered; only https (to an allowed host) is followed */
function redirectTarget(
	location: string | null,
	from: string,
	allowHost: (host: string) => boolean = () => true
): string {
	let next: URL;
	try {
		next = new URL(location ?? '', from);
	} catch {
		throw new Error('The download failed (bad redirect).');
	}
	if (!location || next.protocol !== 'https:' || !allowHost(next.hostname))
		throw new Error('The download failed (bad redirect).');
	return next.href;
}

/** counts (and hashes) the bytes going through and reports each new whole percent; `alive` is called on every chunk */
function counter(
	total: number,
	alive: () => void,
	report: (pct: number) => void,
	hash: Hash
): Transform & { done: () => number } {
	let done = 0,
		last = -1;
	const t = new Transform({
		transform(chunk: Buffer, _enc, cb) {
			alive();
			done += chunk.length;
			if (total && done > total) {
				cb(new ChecksumError("The download is bigger than it should be, so it wasn't used."));
				return;
			}
			hash.update(chunk);
			const pct = total ? Math.floor((done * 100) / total) : 0;
			if (pct !== last) {
				last = pct;
				report(pct);
			}
			cb(null, chunk);
		}
	});
	return Object.assign(t, { done: () => done });
}

export interface DownloadOptions {
	/** sent with the first request only (a redirect's target gets none) */
	headers?: Record<string, string>;
	/** told each new whole percent (0 when the size isn't known) */
	onPercent?: (pct: number) => void;
	/**
	 * what the file must be: its size in bytes and its SHA-256 (hex). A download that doesn't match rejects with a
	 * ChecksumError and leaves nothing at `dest`.
	 */
	expect?: { size?: number; sha?: string };
	/** the hosts the URL and every redirect may point to (default: any https host) */
	allowHost?: (host: string) => boolean;
}

/** how many redirects are followed before giving up */
const MAX_REDIRECTS = 5;

/**
 * Downloads `url` into `dest`. Rejects when the answer isn't a file, when nothing arrives for 30 seconds, when the file
 * can't be written (a full disk, no permission), when fewer bytes arrive than announced, or when it isn't what
 * `options.expect` says: every one of those ends the download, nothing is left hanging and no partial file is kept.
 */
async function download(url: string, dest: string, options: DownloadOptions = {}): Promise<void> {
	try {
		await downloadInto(url, dest, options);
	} catch (e) {
		await fs.promises.rm(dest, { force: true }).catch(() => {});
		throw e;
	}
}

async function downloadInto(url: string, dest: string, options: DownloadOptions): Promise<void> {
	const allowHost = options.allowHost ?? (() => true);
	const first = new URL(url);
	if (first.protocol !== 'https:' && first.protocol !== 'http:')
		throw new Error('The download failed (not a web address).');
	if (!allowHost(first.hostname)) throw new Error('The download failed (not an allowed host).');
	const want = options.expect ?? {};
	const wantSha = want.sha?.toLowerCase() ?? '';
	// gives up when nothing arrives for 30 seconds (connecting, or in the middle), instead of hanging forever
	const stop = new AbortController();
	let idle: ReturnType<typeof setTimeout> | undefined;
	const alive = (): void => {
		clearTimeout(idle);
		idle = setTimeout(() => {
			stop.abort();
		}, 30000);
	};
	try {
		alive();
		// Not net.fetch: it sends the Authorization header on to the download host after the redirect, and it rejects
		// redirect: 'manual'. The redirect is followed by hand below, without the token.
		let at = url;
		let res = await fetch(at, {
			headers: options.headers ?? {},
			redirect: 'manual',
			signal: stop.signal
		});
		// every hop is checked (https, an allowed host); none of them gets the first request's headers
		for (let hops = 0; res.status >= 300 && res.status < 400; hops++) {
			if (hops >= MAX_REDIRECTS) throw new Error('The download failed (too many redirects).');
			alive();
			at = redirectTarget(res.headers.get('location'), at, allowHost);
			res = await fetch(at, { redirect: 'manual', signal: stop.signal });
		}
		if (!res.ok) throw new Error(`The download failed (${res.status}).`);
		if (!res.body) throw new Error('The download failed (no data).');
		const announced = Number(res.headers.get('content-length')) || 0;
		if (want.size && announced && announced !== want.size)
			throw new ChecksumError(
				`The download isn't the size GitHub lists for it (${announced} of ${want.size} bytes), so it wasn't used.`
			);
		const total = want.size || announced;
		const hash = createHash('sha256');
		const count = counter(
			total,
			alive,
			(pct) => {
				options.onPercent?.(pct);
			},
			hash
		);
		await mkdir(path.dirname(dest), { recursive: true });
		// pipeline: waits when the disk is slower than the network, and any failure on either side (a write error, the
		// abort above) ends both and rejects here
		await pipeline(Readable.fromWeb(res.body), count, fs.createWriteStream(dest), {
			signal: stop.signal
		});
		if (total && count.done() !== total)
			throw new Error(
				`The download stopped early (${count.done()} of ${total} bytes). Check the connection and try again.`
			);
		if (wantSha && hash.digest('hex') !== wantSha)
			throw new ChecksumError(
				"The download didn't match the SHA-256 GitHub lists for it, so it wasn't used. Try again."
			);
	} catch (e) {
		if (stop.signal.aborted)
			throw new Error(
				'The download stopped (no answer for 30 seconds). Check the connection and try again.',
				{ cause: e }
			);
		throw e;
	} finally {
		clearTimeout(idle);
	}
}

export { download, redirectTarget };
