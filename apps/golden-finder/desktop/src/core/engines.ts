/* The search engines: each one runs in its own hidden browser window (a real browser, so the engine sees a normal
 * visit), the picture is handed to it the way its own page would, and every web address on the results page is read
 * off it; the page then decides which are the same picture. engineShow shows that window (to answer a robot check, or
 * look); closing it only hides it. Cookies live in the in-memory "engines" session: forgotten when the app quits. */
import { BrowserWindow, type Session } from 'electron';
import { APP_NAME, errorMessage, ICON, isRecord, state } from '../base/index.js';
import { publicUrl } from './address.js';
import { HARVEST, POST, SCROLL } from './scripts.js';
import { UA } from './web.js';

/** an engine's id: what the page names it by (and its window's title) */
export const ENGINE_ID = /^[a-z0-9]{1,20}$/;
/** how long a search may read the results when the page names no time, and the longest it may ask for */
export const DEFAULT_WAIT = 16_000;
export const MAX_WAIT = 60_000;
/** the results page is read this often while it fills in */
export const READ_EVERY = 1500;
/** read at least this long: an engine that shows its first results at once often adds more */
export const SETTLE = 5000;
/** the session every engine window shares: no "persist:", so in memory only */
const PARTITION = 'engines';
/** words of a robot check or a refusal, in the title or the text of a page with few addresses */
const BLOCK =
	/captcha|are you a robot|not a robot|unusual traffic|verify you are human|checking your browser|just a moment|access denied|too many requests/i;

/** a picture handed to an engine as its own upload form would (scripts.ts → POST) */
export interface PostJob {
	action: string;
	fields: Record<string, string>;
	fileField: string;
	name: string;
	mime: string;
	b64: string;
}
export type EngineJob = { url: string } | { post: PostJob };

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' && v ? v : fallback);

/**
 * What engineSearch is asked to do, checked: a results address (`url`), or an upload (`post`) to a public address,
 * with only string fields and a base64 picture. `bad-url` for an address that isn't public, `bad-job` otherwise.
 */
export function readJob(url: string, post: unknown): EngineJob | 'bad-url' | 'bad-job' {
	if (url) return publicUrl(url) ? { url } : 'bad-url';
	if (!isRecord(post)) return 'bad-job';
	const action = str(post['action']);
	if (!publicUrl(action)) return 'bad-url';
	const fields: Record<string, string> = {};
	if (isRecord(post['fields']))
		for (const [k, v] of Object.entries(post['fields'])) if (typeof v === 'string') fields[k] = v;
	const b64 = str(post['b64']);
	if (!/^[A-Za-z0-9+/]*={0,2}$/.test(b64)) return 'bad-job';
	return {
		post: {
			action,
			fields,
			fileField: str(post['fileField']),
			name: str(post['name'], 'image.jpg'),
			mime: str(post['mime'], 'image/jpeg'),
			b64
		}
	};
}

/** what HARVEST answers, narrowed */
export interface Harvest {
	href: string;
	title: string;
	urls: string[];
	text: string;
}
export function asHarvest(v: unknown): Harvest | null {
	if (!isRecord(v) || typeof v['href'] !== 'string' || !Array.isArray(v['urls'])) return null;
	return {
		href: v['href'],
		title: typeof v['title'] === 'string' ? v['title'] : '',
		urls: v['urls'].filter((u): u is string => typeof u === 'string').slice(0, 6001),
		text: typeof v['text'] === 'string' ? v['text'] : ''
	};
}

/** does the results page ask for a robot check (or refuse) instead of showing results? */
export const isBlocked = (h: Harvest): boolean =>
	BLOCK.test(h.title) ||
	/captcha|\/sorry\/|consent\./i.test(h.href) ||
	(h.urls.length < 25 && BLOCK.test(h.text));

/** what readResults needs of a window's webContents */
export interface ResultsPage {
	executeJavaScript(code: string, userGesture?: boolean): Promise<unknown>;
	isLoading(): boolean;
}

const sleep = (ms: number): Promise<void> =>
	new Promise((r) => {
		setTimeout(r, ms);
	});

/**
 * Reads the page every READ_EVERY ms while it fills in (results load after the page itself), scrolling to the bottom
 * each time. Stops once the address and the number of addresses found stayed the same twice with nothing loading,
 * after at least SETTLE ms, or after `wait` ms. The last reading of a web page (not about:blank), null when none came,
 * 'closed' when the window went away meanwhile.
 */
export async function readResults(
	wc: ResultsPage,
	wait: number,
	gone: () => boolean
): Promise<Harvest | 'closed' | null> {
	const t0 = Date.now();
	let last: Harvest | null = null,
		same = 0;
	for (;;) {
		await sleep(READ_EVERY);
		if (gone()) return 'closed';
		const h = asHarvest(await wc.executeJavaScript(HARVEST, true).catch(() => null));
		if (h && /^https?:/.test(h.href)) {
			const unchanged =
				last !== null &&
				h.urls.length === last.urls.length &&
				h.href === last.href &&
				!wc.isLoading();
			same = unchanged ? same + 1 : 0;
			last = h;
			await wc.executeJavaScript(SCROLL, true).catch(() => {});
			if (same >= 2 && Date.now() - t0 > SETTLE) break;
		}
		if (Date.now() - t0 > wait) break;
	}
	return last;
}

/** id → its window */
const engines = new Map<string, BrowserWindow>();
/** sessions already told to refuse permissions and downloads */
const hardened = new WeakSet<Session>();

/** the engines' session: no permission (camera, notifications…) is ever granted, and nothing is downloaded */
function harden(s: Session): void {
	if (hardened.has(s)) return;
	hardened.add(s);
	s.setPermissionRequestHandler((_wc, _permission, callback) => {
		callback(false);
	});
	s.setPermissionCheckHandler(() => false);
	s.on('will-download', (e) => {
		e.preventDefault();
	});
}

/** the engine's window, made (hidden) the first time */
function engineWindow(id: string): BrowserWindow {
	const old = engines.get(id);
	if (old && !old.isDestroyed()) return old;
	const w = new BrowserWindow({
		show: false,
		width: 1300,
		height: 950,
		title: `${APP_NAME} · ${id}`,
		autoHideMenuBar: true,
		backgroundColor: '#ffffff',
		icon: ICON,
		webPreferences: {
			partition: PARTITION,
			contextIsolation: true,
			nodeIntegration: false,
			sandbox: true,
			// the search keeps reading while the window is hidden
			backgroundThrottling: false
		}
	});
	const wc = w.webContents;
	harden(wc.session);
	wc.setUserAgent(UA);
	wc.setAudioMuted(true);
	// results that open a new tab stay in this window; never this PC or the home network
	wc.setWindowOpenHandler(({ url }) => {
		if (publicUrl(url)) wc.loadURL(url).catch(() => {});
		return { action: 'deny' };
	});
	const stayPublic = (e: Electron.Event<{ url: string }>): void => {
		if (!publicUrl(e.url)) e.preventDefault();
	};
	wc.on('will-navigate', stayPublic);
	wc.on('will-redirect', stayPublic);
	// a frame inside a results page too
	wc.on('will-frame-navigate', stayPublic);
	// closing it only hides it: a search may still be reading it (engineClose and quitting destroy it)
	w.on('close', (e) => {
		if (!state.quitting) {
			e.preventDefault();
			w.hide();
		}
	});
	w.on('closed', () => {
		if (engines.get(id) === w) engines.delete(id);
	});
	engines.set(id, w);
	return w;
}

export type SearchAnswer =
	| { ok: true; href: string; title: string; urls: string[]; blocked: boolean; status: number }
	| { ok: false; error: string };

/** resolves when `p` settles or after `ms`, whichever comes first (never rejects) */
const atMost = (p: Promise<unknown>, ms: number): Promise<unknown> =>
	Promise.race([p.catch(() => {}), sleep(ms)]);

/** engineSearch: loads the job in the engine's window and reads the results (the answers: host-bridge.md) */
export async function engineSearch(
	engine: string,
	url: string,
	post: unknown,
	wait: number = DEFAULT_WAIT
): Promise<SearchAnswer> {
	if (!ENGINE_ID.test(engine)) return { ok: false, error: 'bad-job' };
	const job = readJob(url, post);
	if (typeof job === 'string') return { ok: false, error: job };
	// one search per engine at a time: two in one window would read each other's page and status
	if (searching.has(engine)) return { ok: false, error: 'busy' };
	searching.add(engine);
	try {
		return await search(engine, job, wait);
	} finally {
		searching.delete(engine);
	}
}

/** the engines with a search on its way */
const searching = new Set<string>();

async function search(engine: string, job: EngineJob, wait: number): Promise<SearchAnswer> {
	const w = engineWindow(engine);
	const wc = w.webContents;
	// the answer the engine's page came with: an error (4xx, 5xx) is reported as such, never as "nothing found"
	let status = 0,
		failed = '';
	const onNav = (_e: Electron.Event, _url: string, code: number): void => {
		if (code > 0) status = code;
	};
	const onFail = (
		_e: Electron.Event,
		code: number,
		desc: string,
		_url: string,
		main: boolean
	): void => {
		// -3: aborted (a newer navigation took over), not a failure
		if (main && code !== -3) failed = desc || String(code);
	};
	wc.on('did-navigate', onNav);
	wc.on('did-fail-load', onFail);
	try {
		if ('url' in job) await atMost(wc.loadURL(job.url), wait);
		else {
			await atMost(wc.loadURL('about:blank'), wait);
			await wc.executeJavaScript(`${POST}(${JSON.stringify(job.post)})`, true).catch(() => {});
		}
		const last = await readResults(wc, wait, () => w.isDestroyed());
		if (last === 'closed') return { ok: false, error: 'closed' };
		if (!last) return { ok: false, error: failed || 'no-page' };
		return {
			ok: true,
			href: last.href,
			title: last.title,
			urls: last.urls,
			blocked: isBlocked(last),
			status
		};
	} catch (e) {
		return { ok: false, error: w.isDestroyed() ? 'closed' : errorMessage(e) };
	} finally {
		if (!w.isDestroyed()) {
			wc.off('did-navigate', onNav);
			wc.off('did-fail-load', onFail);
		}
	}
}

/** engineShow: shows the engine's window; false when it has none */
export function engineShow(engine: string): { shown: boolean } {
	const w = engines.get(engine);
	if (!w || w.isDestroyed()) return { shown: false };
	w.show();
	w.focus();
	return { shown: true };
}

/** engineClose: destroys that engine's window, or every one when `engine` is '' (also when the app closes) */
export function engineClose(engine = ''): Record<string, never> {
	for (const [id, w] of [...engines]) {
		if (engine && id !== engine) continue;
		engines.delete(id);
		if (!w.isDestroyed()) w.destroy();
	}
	return {};
}
