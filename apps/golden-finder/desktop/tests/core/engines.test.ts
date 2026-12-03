// The engines with Electron's BrowserWindow faked: a window whose page answers HARVEST from a script of readings.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { ResultsPage } from '../../src/core/engines.js';

/** what loadURL does besides resolving: e.g. emit did-navigate */
type OnLoad = (wc: { emit: (name: string, ...a: unknown[]) => void }, url: string) => void;

type Listener = (...args: unknown[]) => void;
/** what the fake page answers to HARVEST, one reading after another (the last one repeats) */
const M = vi.hoisted(() => ({
	readings: [] as unknown[],
	onLoad: undefined as OnLoad | undefined,
	windows: [] as {
		destroyed: boolean;
		shown: boolean;
		opts: unknown;
		webContents: { js: string[]; listeners: Map<string, Listener[]>; loading: boolean };
	}[]
}));

vi.mock('electron', () => {
	class FakeContents {
		js: string[] = [];
		listeners = new Map<string, Listener[]>();
		loading = false;
		session = {
			setPermissionRequestHandler: vi.fn(),
			setPermissionCheckHandler: vi.fn(),
			on: vi.fn()
		};
		setUserAgent = vi.fn();
		setAudioMuted = vi.fn();
		setWindowOpenHandler = vi.fn();
		constructor(private readonly win: { destroyed: boolean }) {}
		on(name: string, fn: Listener): this {
			this.listeners.set(name, [...(this.listeners.get(name) ?? []), fn]);
			return this;
		}
		off(name: string, fn: Listener): this {
			this.listeners.set(
				name,
				(this.listeners.get(name) ?? []).filter((f) => f !== fn)
			);
			return this;
		}
		emit(name: string, ...a: unknown[]): void {
			for (const fn of this.listeners.get(name) ?? []) fn({}, ...a);
		}
		loadURL(url: string): Promise<void> {
			M.onLoad?.(this, url);
			return Promise.resolve();
		}
		isLoading(): boolean {
			return this.loading;
		}
		executeJavaScript(code: string): Promise<unknown> {
			if (this.win.destroyed) return Promise.reject(new Error('destroyed'));
			this.js.push(code);
			if (code.startsWith('(() => {')) {
				const next = M.readings.length > 1 ? M.readings.shift() : M.readings[0];
				return Promise.resolve(next);
			}
			return Promise.resolve(true);
		}
	}
	class BrowserWindow {
		destroyed = false;
		shown = false;
		webContents: FakeContents;
		constructor(readonly opts: unknown) {
			this.webContents = new FakeContents(this);
			M.windows.push(this);
		}
		on = vi.fn();
		isDestroyed(): boolean {
			return this.destroyed;
		}
		destroy(): void {
			this.destroyed = true;
		}
		show(): void {
			this.shown = true;
		}
		focus(): void {}
		hide(): void {}
	}
	return { BrowserWindow };
});

const E = await import('../../src/core/engines.js');
const { HARVEST, POST } = await import('../../src/core/scripts.js');

const page = (
	href: string,
	urls: string[] = ['https://a.example/1.jpg'],
	title = 'Results',
	text = ''
) => ({
	href,
	title,
	urls,
	text,
	height: 1000
});
const RESULTS = 'https://engine.example/search?q=1';

beforeEach(() => {
	vi.useFakeTimers();
	M.readings = [];
	M.onLoad = undefined;
});
afterEach(() => {
	E.engineClose();
	M.windows.length = 0;
	vi.useRealTimers();
});

describe('readJob', () => {
	test('a public results address', () => {
		expect(E.readJob(RESULTS, null)).toEqual({ url: RESULTS });
	});
	test('a private results address: bad-url', () => {
		expect(E.readJob('http://192.168.0.1/', null)).toBe('bad-url');
	});
	test('an upload: only string fields, defaults for name and type', () => {
		expect(
			E.readJob('', {
				action: 'https://engine.example/upload',
				fields: { a: '1', b: 2 },
				b64: 'QUJD'
			})
		).toEqual({
			post: {
				action: 'https://engine.example/upload',
				fields: { a: '1' },
				fileField: '',
				name: 'image.jpg',
				mime: 'image/jpeg',
				b64: 'QUJD'
			}
		});
	});
	test('an upload to a private address: bad-url', () => {
		expect(E.readJob('', { action: 'http://localhost/upload', b64: '' })).toBe('bad-url');
	});
	test('a picture that is not base64: bad-job', () => {
		expect(E.readJob('', { action: 'https://engine.example/u', b64: '");alert(1);("' })).toBe(
			'bad-job'
		);
	});
	test('neither: bad-job', () => {
		expect(E.readJob('', 'nope')).toBe('bad-job');
		expect(E.readJob('', undefined)).toBe('bad-job');
	});
});

describe('isBlocked', () => {
	test('a robot check in the title, the address, or the text of a page with few addresses', () => {
		expect(E.isBlocked({ href: RESULTS, title: 'Just a moment...', urls: [], text: '' })).toBe(
			true
		);
		expect(
			E.isBlocked({ href: 'https://www.google.com/sorry/index', title: '', urls: [], text: '' })
		).toBe(true);
		expect(
			E.isBlocked({ href: RESULTS, title: '', urls: [], text: 'Unusual traffic from your network' })
		).toBe(true);
	});
	test('a full results page that mentions captcha in its text is not', () => {
		const urls = Array.from({ length: 30 }, (_, i) => `https://a.example/${i}`);
		expect(E.isBlocked({ href: RESULTS, title: 'Results', urls, text: 'captcha solver' })).toBe(
			false
		);
	});
});

describe('asHarvest', () => {
	test('only string addresses; not a reading: null', () => {
		expect(E.asHarvest({ href: RESULTS, urls: ['a', 1, null] })).toEqual({
			href: RESULTS,
			title: '',
			urls: ['a'],
			text: ''
		});
		expect(E.asHarvest(null)).toBeNull();
		expect(E.asHarvest({ href: 1, urls: [] })).toBeNull();
	});
});

/** a fake results page: answers HARVEST from M.readings */
function fakePage(loading = false): { js: string[]; page: ResultsPage } {
	const js: string[] = [];
	return {
		js,
		page: {
			executeJavaScript: (code: string) => {
				js.push(code);
				if (code !== HARVEST) return Promise.resolve(true);
				return Promise.resolve(M.readings.length > 1 ? M.readings.shift() : M.readings[0]);
			},
			isLoading: () => loading
		}
	};
}
const harvests = (js: string[]): number => js.filter((c) => c === HARVEST).length;

describe('readResults', () => {
	test('stops once unchanged twice, after at least 5 s', async () => {
		M.readings = [page(RESULTS)];
		const { js, page: p } = fakePage();
		const done = E.readResults(p, 16000, () => false);
		await vi.advanceTimersByTimeAsync(16000);
		expect(await done).toMatchObject({ href: RESULTS });
		// readings at 1.5, 3, 4.5 (unchanged twice, but before 5 s) and 6 s
		expect(harvests(js)).toBe(4);
	});
	test('scrolls to the bottom after each reading of a web page', async () => {
		M.readings = [page(RESULTS)];
		const { js, page: p } = fakePage();
		const done = E.readResults(p, 16000, () => false);
		await vi.advanceTimersByTimeAsync(16000);
		await done;
		expect(js.filter((c) => c.startsWith('window.scrollTo'))).toHaveLength(4);
	});
	test('a page that keeps growing is read until wait', async () => {
		M.readings = Array.from({ length: 20 }, (_, i) =>
			page(
				RESULTS,
				Array.from({ length: i + 1 }, (_x, k) => `https://a.example/${k}`)
			)
		);
		const { js, page: p } = fakePage();
		const done = E.readResults(p, 9000, () => false);
		await vi.advanceTimersByTimeAsync(20000);
		const last = await done;
		expect(harvests(js)).toBe(7); // 1.5 … 10.5 s: the first reading past 9 s ends it
		expect(last !== 'closed' && last?.urls).toHaveLength(7);
	});
	test('still loading: never counted as unchanged', async () => {
		M.readings = [page(RESULTS)];
		const { js, page: p } = fakePage(true);
		const done = E.readResults(p, 7000, () => false);
		await vi.advanceTimersByTimeAsync(10000);
		await done;
		expect(harvests(js)).toBe(5); // up to 7.5 s, past wait
	});
	test('only about:blank until wait: null', async () => {
		M.readings = [page('about:blank')];
		const { page: p } = fakePage();
		const done = E.readResults(p, 4000, () => false);
		await vi.advanceTimersByTimeAsync(10000);
		expect(await done).toBeNull();
	});
	test('the window went away: closed', async () => {
		M.readings = [page(RESULTS)];
		const { page: p } = fakePage();
		const done = E.readResults(p, 16000, () => true);
		await vi.advanceTimersByTimeAsync(2000);
		expect(await done).toBe('closed');
	});
});

describe('engineSearch', () => {
	test('a bad engine id: bad-job, no window', async () => {
		for (const id of ['', 'Google', 'a-b', '../x', 'x'.repeat(21)])
			expect(await E.engineSearch(id, RESULTS, null)).toEqual({ ok: false, error: 'bad-job' });
		expect(M.windows).toHaveLength(0);
	});
	test('a private address: bad-url, no window', async () => {
		expect(await E.engineSearch('bing', 'http://10.1.1.1/', null)).toEqual({
			ok: false,
			error: 'bad-url'
		});
		expect(M.windows).toHaveLength(0);
	});
	test('loads the address in a hidden, in-memory window and answers what it read', async () => {
		M.readings = [page(RESULTS, ['https://a.example/1.jpg', 'https://b.example/2.jpg'])];
		M.onLoad = (wc) => {
			wc.emit('did-navigate', RESULTS, 200);
		};
		const done = E.engineSearch('bing', RESULTS, null);
		await vi.advanceTimersByTimeAsync(10000);
		expect(await done).toEqual({
			ok: true,
			href: RESULTS,
			title: 'Results',
			urls: ['https://a.example/1.jpg', 'https://b.example/2.jpg'],
			blocked: false,
			status: 200
		});
		const w = M.windows[0];
		expect(w?.opts).toMatchObject({
			show: false,
			webPreferences: { partition: 'engines', sandbox: true, backgroundThrottling: false }
		});
		// its listeners for this search are gone afterwards
		expect(w?.webContents.listeners.get('did-navigate')).toEqual([]);
	});
	test('one window per engine, used again', async () => {
		M.readings = [page(RESULTS)];
		const a = E.engineSearch('bing', RESULTS, null);
		await vi.advanceTimersByTimeAsync(10000);
		await a;
		const b = E.engineSearch('bing', RESULTS, null);
		await vi.advanceTimersByTimeAsync(10000);
		await b;
		expect(M.windows).toHaveLength(1);
	});
	test('a robot check: blocked', async () => {
		M.readings = [page(RESULTS, [], 'Just a moment...')];
		const done = E.engineSearch('yandex', RESULTS, null);
		await vi.advanceTimersByTimeAsync(10000);
		expect(await done).toMatchObject({ ok: true, blocked: true });
	});
	test('the page failed to load: its error', async () => {
		M.readings = [page('about:blank')];
		M.onLoad = (wc) => {
			wc.emit('did-fail-load', -105, 'ERR_NAME_NOT_RESOLVED', RESULTS, true);
		};
		const done = E.engineSearch('bing', RESULTS, null, 3000);
		await vi.advanceTimersByTimeAsync(10000);
		expect(await done).toEqual({ ok: false, error: 'ERR_NAME_NOT_RESOLVED' });
	});
	test('an upload: the form script is run with the job', async () => {
		M.readings = [page(RESULTS)];
		const post = { action: 'https://engine.example/up', fileField: 'file', b64: 'QUJD' };
		const done = E.engineSearch('tineye', '', post);
		await vi.advanceTimersByTimeAsync(10000);
		expect(await done).toMatchObject({ ok: true });
		const ran = M.windows[0]?.webContents.js.find((c) => c.startsWith(POST));
		expect(ran).toContain('"action":"https://engine.example/up"');
		expect(ran).toContain('"fileField":"file"');
	});
	test('a second search on the same engine while one runs: busy; another engine is fine', async () => {
		M.readings = [page(RESULTS)];
		const first = E.engineSearch('bing', RESULTS, null);
		expect(await E.engineSearch('bing', RESULTS, null)).toEqual({ ok: false, error: 'busy' });
		const other = E.engineSearch('yandex', RESULTS, null);
		await vi.advanceTimersByTimeAsync(10000);
		expect((await first).ok).toBe(true);
		expect((await other).ok).toBe(true);
	});
	test('closed while it reads: closed', async () => {
		M.readings = [page(RESULTS)];
		const done = E.engineSearch('bing', RESULTS, null);
		await vi.advanceTimersByTimeAsync(100);
		E.engineClose('bing');
		await vi.advanceTimersByTimeAsync(5000);
		expect(await done).toEqual({ ok: false, error: 'closed' });
	});
});

describe('engineShow / engineClose', () => {
	test('shows a window that is there; nothing for one that is not', async () => {
		M.readings = [page(RESULTS)];
		const done = E.engineSearch('bing', RESULTS, null);
		await vi.advanceTimersByTimeAsync(10000);
		await done;
		expect(E.engineShow('bing')).toEqual({ shown: true });
		expect(M.windows[0]?.shown).toBe(true);
		expect(E.engineShow('google')).toEqual({ shown: false });
	});
	test('closes one, or every one', async () => {
		M.readings = [page(RESULTS)];
		for (const id of ['a', 'b', 'c']) {
			const done = E.engineSearch(id, RESULTS, null);
			await vi.advanceTimersByTimeAsync(10000);
			await done;
		}
		expect(E.engineClose('b')).toEqual({});
		expect(M.windows.map((w) => w.destroyed)).toEqual([false, true, false]);
		E.engineClose();
		expect(M.windows.every((w) => w.destroyed)).toBe(true);
		expect(E.engineShow('a')).toEqual({ shown: false });
	});
});
