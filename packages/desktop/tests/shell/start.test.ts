// Start-up and quit: the single-instance claim, what is read before the window opens, the background update check,
// and the quit that waits for pending writes. Electron's app is a stand-in that keeps its listeners.
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { AppStatus, Status } from '../../src/base/index.js';

const { root } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	return { root: tempDir() };
});
type Listener = (...args: unknown[]) => void;
const M = vi.hoisted(() => ({
	on: new Map<string, Listener[]>(),
	ready: null as null | (() => void),
	quit: vi.fn(),
	exit: vi.fn(),
	errorBox: vi.fn<(title: string, text: string) => void>(),
	notes: [] as { title: string; body: string }[],
	claim: vi.fn<() => boolean>(),
	registerCalls: vi.fn(),
	loadCatalog: vi.fn<() => Promise<void>>(),
	fetchLatest: vi.fn<() => Promise<void>>(),
	status: vi.fn<(fresh?: boolean) => Promise<Status>>(),
	save: vi.fn<() => Promise<void>>(),
	saveUsage: vi.fn<() => Promise<void>>(),
	saved: vi.fn<() => Promise<void>>(),
	trackUse: vi.fn(),
	forgetUsage: vi.fn(),
	stopTracking: vi.fn(),
	stopHelper: vi.fn(),
	createWindow: vi.fn(),
	createTray: vi.fn(),
	D: { notify: false, useTrack: false, startup: false, notified: {} }
}));
vi.mock('electron', () => ({
	app: {
		on: (name: string, fn: Listener) => {
			M.on.set(name, [...(M.on.get(name) ?? []), fn]);
		},
		whenReady: () =>
			new Promise<void>((r) => {
				M.ready = r;
			}),
		quit: M.quit,
		exit: M.exit,
		setAppUserModelId: () => {},
		getAppPath: () => root,
		getVersion: () => '1.8.0'
	},
	dialog: { showErrorBox: M.errorBox },
	Notification: class {
		constructor(private o: { title: string; body: string }) {}
		on(): void {}
		show(): void {
			M.notes.push(this.o);
		}
	}
}));
vi.mock('../../src/base/index.js', async (load) => ({
	...(await load<typeof import('../../src/base/index.js')>()),
	LNX: false
}));
vi.mock('../../src/platform/index.js', () => ({ claim: M.claim, stop: M.stopHelper }));
vi.mock('../../src/actions/index.js', () => ({
	registerCalls: M.registerCalls,
	applyMenu: () => Promise.resolve(),
	applyStartup: () => Promise.resolve()
}));
vi.mock('../../src/core/index.js', () => ({
	CHECK_EVERY: 3 * 3600 * 1000,
	D: M.D,
	fetchLatest: M.fetchLatest,
	findSelf: () => Promise.resolve(),
	forgetUsage: M.forgetUsage,
	helperStart: () => {},
	loadCatalog: M.loadCatalog,
	loadData: () => Promise.resolve(),
	logged: () => Promise.resolve(),
	pruneUse: () => {},
	refreshPage: () => Promise.resolve(),
	save: M.save,
	saved: M.saved,
	saveUsage: M.saveUsage,
	status: M.status,
	stopTracking: M.stopTracking,
	trackUse: M.trackUse,
	ulog: () => {}
}));
vi.mock('../../src/shell/window.js', () => ({
	createWindow: M.createWindow,
	showWindow: () => {}
}));
vi.mock('../../src/shell/tray-menu.js', () => ({ createTray: M.createTray }));
// the kit's text size keys are the real ones; its tray is a stand-in
vi.mock('@agoldenhub/desktop-kit/shell', async (load) => ({
	...(await load<typeof import('@agoldenhub/desktop-kit/shell')>()),
	prepare: () => Promise.resolve(),
	trayWritten: () => Promise.resolve()
}));

const { state } = await import('../../src/base/index.js');

/** waits until `check` passes, looking often */
const soon = (check: () => void): Promise<void> => vi.waitFor(check, { interval: 1 });
/** runs the listeners Electron would for `name` */
const emit = (name: string, ...args: unknown[]): void => {
	for (const fn of M.on.get(name) ?? []) fn(...args);
};
/** start(), from a fresh module (its quit state starts over) */
async function start(): Promise<boolean> {
	vi.resetModules();
	return (await import('../../src/shell/start.js')).start();
}
/** start() and Electron's ready, up to the window */
async function started(): Promise<void> {
	expect(await start()).toBe(true);
	M.ready?.();
	await soon(() => {
		expect(M.createWindow).toHaveBeenCalled();
	});
}
const entry = (key: string, latest: string, updatable = true): AppStatus =>
	({ key, name: `App ${key}`, latest, updatable }) as AppStatus;

beforeEach(() => {
	vi.clearAllMocks();
	vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval'] });
	M.on.clear();
	M.ready = null;
	M.notes.length = 0;
	M.claim.mockReturnValue(true);
	M.loadCatalog.mockResolvedValue();
	M.fetchLatest.mockResolvedValue();
	M.status.mockResolvedValue({ apps: [] as AppStatus[] } as Status);
	M.save.mockResolvedValue();
	M.saveUsage.mockResolvedValue();
	M.saved.mockResolvedValue();
	Object.assign(M.D, { notify: false, useTrack: false, startup: false, notified: {} });
	state.token = '';
	state.quitting = false;
	fs.rmSync(path.join(root, 'update-config.json'), { force: true });
});
afterEach(() => {
	vi.useRealTimers();
});
afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});

describe('start', () => {
	test('a second copy ends at once: no calls, no window', async () => {
		M.claim.mockReturnValue(false);
		expect(await start()).toBe(false);
		expect(M.registerCalls).not.toHaveBeenCalled();
		expect(M.on.has('before-quit')).toBe(false);
	});
	test('the first copy registers the calls before the window opens', async () => {
		await started();
		expect(M.registerCalls).toHaveBeenCalledOnce();
		expect(M.createTray).toHaveBeenCalledOnce();
	});
	test("a catalog that can't be read says why and ends the app", async () => {
		M.loadCatalog.mockRejectedValue(new Error('catalog.json is not a list of apps.'));
		await start();
		M.ready?.();
		await soon(() => {
			expect(M.exit).toHaveBeenCalledWith(1);
		});
		expect(M.errorBox).toHaveBeenCalledWith(
			'aGoldenHub',
			"aGoldenHub couldn't start: catalog.json is not a list of apps."
		);
		expect(M.createWindow).not.toHaveBeenCalled();
	});
});

describe('the GitHub token (update-config.json, written by CI)', () => {
	test('is read before the window opens', async () => {
		fs.writeFileSync(path.join(root, 'update-config.json'), JSON.stringify({ token: 'ci-token' }));
		await started();
		expect(state.token).toBe('ci-token');
	});
	test.each([
		['missing', null],
		['not JSON', '{token'],
		['a token that is not text', JSON.stringify({ token: { a: 1 } })]
	])('%s: no token, and the app starts anyway', async (_what, text) => {
		if (text !== null) fs.writeFileSync(path.join(root, 'update-config.json'), text);
		await started();
		expect(state.token).toBe('');
	});
});

describe('use tracking at start', () => {
	test('5 s after start: on, it starts; off, what was noted before is forgotten', async () => {
		M.D.useTrack = true;
		await started();
		await vi.advanceTimersByTimeAsync(5000);
		expect(M.trackUse).toHaveBeenCalledOnce();
		vi.clearAllMocks();
		M.D.useTrack = false;
		await started();
		await vi.advanceTimersByTimeAsync(5000);
		expect(M.forgetUsage).toHaveBeenCalledOnce();
		expect(M.trackUse).not.toHaveBeenCalled();
	});
});

describe('the background check', () => {
	test('"Tell me about updates" off: GitHub is not asked', async () => {
		await started();
		await vi.advanceTimersByTimeAsync(8000);
		expect(M.fetchLatest).not.toHaveBeenCalled();
	});
	test('on: 8 s after start, one notification for the apps with a new version, each version told once', async () => {
		M.D.notify = true;
		M.status.mockResolvedValue({
			apps: [entry('a', '2.0.0'), entry('b', '3.1.0'), entry('c', '9.0.0', false)]
		} as Status);
		await started();
		await vi.advanceTimersByTimeAsync(8000);
		await soon(() => {
			expect(M.notes).toHaveLength(1);
		});
		expect(M.notes[0]).toMatchObject({
			title: '2 apps have updates',
			body: 'App a 2.0, App b 3.1. Click to open aGoldenHub.'
		});
		expect(M.D.notified).toEqual({ a: '2.0.0', b: '3.1.0' });
		expect(M.save).toHaveBeenCalled();
		// every 3 hours after that: the same versions are not told again
		await vi.advanceTimersByTimeAsync(3 * 3600 * 1000);
		expect(M.fetchLatest).toHaveBeenCalledTimes(2);
		expect(M.notes).toHaveLength(1);
	});
	test('a newer version than the one told is told again', async () => {
		M.D.notify = true;
		M.D.notified = { a: '2.0.0' };
		M.status.mockResolvedValue({ apps: [entry('a', '2.1.0')] } as Status);
		await started();
		await vi.advanceTimersByTimeAsync(8000);
		await soon(() => {
			expect(M.notes).toEqual([
				expect.objectContaining({
					title: 'App a has an update',
					body: 'App a 2.1. Click to open aGoldenHub.'
				})
			]);
		});
	});
	test('a check that fails is logged, never thrown, and the next one still runs', async () => {
		M.D.notify = true;
		M.fetchLatest.mockRejectedValueOnce(new Error('offline'));
		await started();
		await vi.advanceTimersByTimeAsync(8000);
		await vi.advanceTimersByTimeAsync(3 * 3600 * 1000);
		expect(M.fetchLatest).toHaveBeenCalledTimes(2);
	});
});

describe('quitting', () => {
	test('the first quit is held until pending writes are done, then asked again and let through', async () => {
		let release: () => void = () => {};
		M.saveUsage.mockReturnValue(
			new Promise<void>((r) => {
				release = r;
			})
		);
		await started();
		const first = { preventDefault: vi.fn() };
		emit('before-quit', first);
		expect(first.preventDefault).toHaveBeenCalled();
		expect(state.quitting).toBe(true);
		expect(M.stopTracking).toHaveBeenCalled();
		expect(M.stopHelper).toHaveBeenCalled();
		expect(M.quit).not.toHaveBeenCalled();
		release();
		await soon(() => {
			expect(M.quit).toHaveBeenCalledOnce();
		});
		const second = { preventDefault: vi.fn() };
		emit('before-quit', second);
		expect(second.preventDefault).not.toHaveBeenCalled();
	});
});

describe('text size keys', () => {
	const page = () => {
		const wcOn = new Map<string, Listener>();
		const wc = {
			on: (n: string, fn: Listener) => wcOn.set(n, fn),
			executeJavaScript: vi.fn<(js: string) => Promise<unknown>>(() => Promise.resolve())
		};
		emit('web-contents-created', {}, wc);
		const press = (input: Record<string, unknown>): boolean => {
			const e = { preventDefault: vi.fn() };
			wcOn.get('before-input-event')?.(e, { type: 'keyDown', ...input });
			return e.preventDefault.mock.calls.length > 0;
		};
		return { wc, press };
	};
	test('Ctrl + / − / 0 go to the page instead of Electron’s zoom', async () => {
		await start();
		const { wc, press } = page();
		expect(press({ key: '+', control: true })).toBe(true);
		expect(press({ key: '0', meta: true })).toBe(true);
		expect(wc.executeJavaScript).toHaveBeenCalledWith('window.agTextSize && agTextSize.key("+")');
	});
	test('other keys, Alt combinations and plain keys are left alone', async () => {
		await start();
		const { wc, press } = page();
		expect(press({ key: '+', control: true, alt: true })).toBe(false);
		expect(press({ key: '+' })).toBe(false);
		expect(press({ key: 'a', control: true })).toBe(false);
		expect(wc.executeJavaScript).not.toHaveBeenCalled();
	});
});
