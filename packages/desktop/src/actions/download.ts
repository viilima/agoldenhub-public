import { gh, pageRun } from '../core/index.js';
import fs from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
/** tells the page how far an install is (window.hubProgress, see apps/app-store/svelte-app/src/lib/components/hub/start.ts) */
function progress(key: string, pct: number, text: string): void {
	void pageRun(
		`window.hubProgress&&window.hubProgress(${JSON.stringify(key)},${pct},${JSON.stringify(text)})`
	);
}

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

/**
 * Downloads `url` into `dest`. Rejects when the answer isn't a file, when nothing arrives for 30 seconds, or when the
 * file can't be written (a full disk, no permission): every one of those ends the download, nothing is left hanging.
 */
async function download(key: string, url: string, dest: string): Promise<void> {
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
			headers: gh('application/octet-stream'),
			redirect: 'manual',
			signal: stop.signal
		});
		if (res.status >= 300 && res.status < 400) {
			alive();
			// one hop only: a second redirect would skip redirectTarget()'s https check, so it fails instead
			res = await fetch(redirectTarget(res.headers.get('location'), url), {
				redirect: 'error',
				signal: stop.signal
			});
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
				progress(key, pct, `Downloading… ${pct}%`);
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

export { download, progress, redirectTarget };
