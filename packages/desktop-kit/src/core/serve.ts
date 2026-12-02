/* A page served at an http address of the app's own (http://localhost:<port>/), answered by the app from its own files:
 * nothing listens on the port. For an app whose earlier versions opened their page there, since the page's saved data
 * (localStorage) belongs to that address. Everything else on http goes out as usual. The window's guards
 * (isInternalNavigation, isTrustedSender) take that address as the page's URL. */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { net, protocol } from 'electron';

/** an address servePage() may answer: localhost or 127.0.0.1 with a port (1 to 65535) */
export function isPageHost(host: string): boolean {
	const port = /^(?:localhost|127\.0\.0\.1):(\d{1,5})$/.exec(host)?.[1];
	return port !== undefined && Number(port) >= 1 && Number(port) <= 65535;
}

/**
 * The file under `root` an address asks for ('/' is index.html), or null: another host, outside `root`, or no such
 * file. Answers only what is inside `root`, whatever `..` or %2e%2e the address holds.
 */
export function servedFile(root: string, url: string, host: string): string | null {
	let u: URL;
	try {
		u = new URL(url);
	} catch {
		return null;
	}
	if (u.protocol !== 'http:' || u.host !== host) return null;
	let rel: string;
	try {
		rel = decodeURIComponent(u.pathname);
	} catch {
		return null;
	}
	if (rel === '/' || rel === '') rel = '/index.html';
	const base = path.resolve(root);
	const file = path.resolve(base, `.${rel}`);
	if (!file.startsWith(base + path.sep)) return null;
	try {
		return fs.statSync(file).isFile() ? file : null;
	} catch {
		return null;
	}
}

/** From now on http://<host>/… is answered from `root`. Call once Electron is ready, before the window loads it. */
export function servePage(host: string, root: string): void {
	protocol.handle('http', (req) => {
		let asked: URL;
		try {
			asked = new URL(req.url);
		} catch {
			return new Response('', { status: 400 });
		}
		if (asked.host !== host) return net.fetch(req, { bypassCustomProtocolHandlers: true });
		const file = servedFile(root, req.url, host);
		if (!file) return new Response('Not found', { status: 404 });
		return net.fetch(pathToFileURL(file).href);
	});
}
