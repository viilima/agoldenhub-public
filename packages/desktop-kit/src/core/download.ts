// Downloading a release file: progress in whole percents, a redirect followed by hand (only to https, without the
// first request's headers, which may carry a GitHub token), and nothing left hanging when the network or the disk fails.
import fs from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
/** where a redirect points, resolved against the URL that answered; only https is followed */
function redirectTarget(location: string | null, from: string): string {
	let next: URL;
	try {
		next = new URL(location ?? '', from);
	} catch {
		throw new Error('The download failed (bad redirect).');
	}
	if (!location || next.protocol !== 'https:')
		throw new Error('The download failed (bad redirect).');
	return next.href;
}

/** counts the bytes going through and reports each new whole percent; `alive` is called on every chunk */
function counter(total: number, alive: () => void, report: (pct: number) => void): Transform {
	let done = 0,
		last = -1;
	return new Transform({
		transform(chunk: Buffer, _enc, cb) {
			alive();
			done += chunk.length;
			const pct = total ? Math.floor((done * 100) / total) : 0;
			if (pct !== last) {
				last = pct;
				report(pct);
			}
			cb(null, chunk);
		}
	});
}

export interface DownloadOptions {
	/** sent with the first request only (a redirect's target gets none) */
	headers?: Record<string, string>;
	/** told each new whole percent (0 when the size isn't known) */
	onPercent?: (pct: number) => void;
}

/**
 * Downloads `url` into `dest`. Rejects when the answer isn't a file, when nothing arrives for 30 seconds, or when the
 * file can't be written (a full disk, no permission): every one of those ends the download, nothing is left hanging.
 */
async function download(url: string, dest: string, options: DownloadOptions = {}): Promise<void> {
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
		let res = await fetch(url, {
			headers: options.headers ?? {},
			redirect: 'manual',
			signal: stop.signal
		});
		if (res.status >= 300 && res.status < 400) {
			alive();
			res = await fetch(redirectTarget(res.headers.get('location'), url), { signal: stop.signal });
		}
		if (!res.ok) throw new Error(`The download failed (${res.status}).`);
		if (!res.body) throw new Error('The download failed (no data).');
		const total = Number(res.headers.get('content-length')) || 0;
		await mkdir(path.dirname(dest), { recursive: true });
		// pipeline: waits when the disk is slower than the network, and any failure on either side (a write error, the
		// abort above) ends both and rejects here
		await pipeline(
			Readable.fromWeb(res.body),
			counter(total, alive, (pct) => {
				options.onPercent?.(pct);
			}),
			fs.createWriteStream(dest),
			{ signal: stop.signal }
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
