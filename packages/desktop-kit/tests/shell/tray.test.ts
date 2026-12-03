// The window/tray options (the `tray-opt` channel, tray.json) and the window's place (window.json): both are read from
// what the page sends or what is on disk, so both are untrusted. Electron is a stand-in; the window is a fake.
import fs from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { afterAll, afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	return { root: tempDir() };
});
type TrayOpt = (event: unknown, value: unknown) => Promise<unknown>;
interface Display {
	id: number;
	bounds: { x: number; y: number; width: number; height: number };
	workArea: { x: number; y: number; width: number; height: number };
}
const M = vi.hoisted(() => ({
	handlers: new Map<string, TrayOpt>(),
	/** the "Quit?" question (the app's own pop-up): 0 is Quit */
	ask: vi.fn<(...args: unknown[]) => Promise<{ response: number; checkboxChecked: boolean }>>(() =>
		Promise.resolve({ response: 1, checkboxChecked: false })
	),
	quit: vi.fn(),
	displays: [] as Display[],
	trays: [] as unknown[]
}));
vi.mock('electron', async () => {
	const stub = (await import('../support/fixtures.js')).electronStub(root);
	class Tray {
		constructor() {
			M.trays.push(this);
		}
		setToolTip(): void {}
		on(): void {}
		setContextMenu(): void {}
		destroy(): void {}
	}
	return {
		...stub,
		app: { ...stub.app, on: () => {}, quit: M.quit },
		ipcMain: {
			handle: (channel: string, fn: TrayOpt) => {
				M.handlers.set(channel, fn);
			}
		},
		Menu: { buildFromTemplate: () => ({}) },
		screen: {
			getAllDisplays: () => M.displays,
			getDisplayMatching: () => M.displays[0]
		},
		shell: { openPath: () => Promise.resolve('') },
		Tray
	};
});
vi.mock('../../src/shell/danger.js', () => ({ wire: () => {} }));
vi.mock('../../src/platform/index.js', async (original) => ({
	...(await original<typeof import('../../src/platform/index.js')>()),
	box: M.ask
}));
vi.mock('../../src/shell/tray-icon.js', () => ({ trayIcon: () => ({}) }));

/** the page's URL, as the app passes it to attach() */
const PAGE_URL = 'file:///app/page/index.html';

const userData = path.join(root, 'userData');
const trayJson = path.join(userData, 'tray.json');
const windowJson = path.join(userData, 'window.json');
const MONITOR: Display = {
	id: 7,
	bounds: { x: 0, y: 0, width: 1920, height: 1080 },
	workArea: { x: 0, y: 0, width: 1920, height: 1040 }
};

/** the parts of a BrowserWindow tray.ts uses */
class FakeWindow extends EventEmitter {
	bounds = { x: 10, y: 20, width: 900, height: 700 };
	minimized = false;
	maximized = false;
	visible = true;
	hidden = false;
	maximizeCalls = 0;
	setBoundsCalls: { x: number; y: number; width: number; height: number }[] = [];
	isDestroyed = (): boolean => false;
	isMinimized = (): boolean => this.minimized;
	isFullScreen = (): boolean => false;
	isMaximized = (): boolean => this.maximized;
	isVisible = (): boolean => this.visible;
	getBounds = () => this.bounds;
	getNormalBounds = () => this.bounds;
	getMinimumSize = (): number[] => [400, 300];
	setBounds = (b: { x: number; y: number; width: number; height: number }): void => {
		this.setBoundsCalls.push(b);
		this.bounds = b;
	};
	maximize = (): void => {
		this.maximizeCalls++;
	};
	hide = (): void => {
		this.hidden = true;
	};
	show = (): void => {};
	focus = (): void => {};
	restore = (): void => {};
}

/**
 * tray.ts, loaded fresh (its saved options and window place are read once per load) after writing `files` into
 * userData; returns it with the window it was attached to and its `tray-opt` handler.
 */
async function load(
	files: { tray?: unknown; window?: unknown } = {},
	options: { tray?: () => unknown } = {}
) {
	fs.rmSync(userData, { recursive: true, force: true });
	fs.mkdirSync(userData, { recursive: true });
	if (files.tray !== undefined) fs.writeFileSync(trayJson, JSON.stringify(files.tray));
	if (files.window !== undefined)
		fs.writeFileSync(
			windowJson,
			typeof files.window === 'string' ? files.window : JSON.stringify(files.window)
		);
	vi.resetModules();
	M.handlers.clear();
	const tray = await import('../../src/shell/tray.js');
	await tray.prepare();
	const w = new FakeWindow();
	// eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- a stand-in: no Electron in tests
	tray.attach(w as unknown as Electron.BrowserWindow, {
		name: 'aGoldenHub',
		pageUrl: PAGE_URL,
		icon: '',
		tray: (options.tray ?? (() => null)) as () => Electron.Tray | null
	});
	const opt = M.handlers.get('tray-opt');
	if (!opt) throw new Error('tray-opt was not registered');
	return { tray, w, opt };
}
const fromPage = { senderFrame: { url: PAGE_URL }, sender: { id: 1 } };

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
	M.ask.mockReset().mockResolvedValue({ response: 1, checkboxChecked: false });
	M.quit.mockClear();
	M.displays = [MONITOR];
	M.trays.length = 0;
});
afterEach(() => {
	vi.useRealTimers();
});
afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});

describe('tray-opt', () => {
	test('answers the switches saved in tray.json (all off without one)', async () => {
		expect(await (await load()).opt(fromPage, null)).toEqual({
			min: false,
			close: false,
			ask: false
		});
		const { opt } = await load({ tray: { min: true, close: false, ask: true } });
		expect(await opt(fromPage, null)).toEqual({ min: true, close: false, ask: true });
	});
	test('a broken tray.json counts as all off', async () => {
		fs.mkdirSync(userData, { recursive: true });
		const { opt } = await load({ tray: [true, true] });
		expect(await opt(fromPage, null)).toEqual({ min: false, close: false, ask: false });
	});
	test('a switch changes only for a real true or false, and the change is saved', async () => {
		const { tray, opt } = await load({ tray: { min: true, close: false, ask: false } });
		expect(await opt(fromPage, { min: 'false', close: 1, ask: true })).toEqual({
			min: true,
			close: false,
			ask: true
		});
		await tray.trayWritten();
		expect(JSON.parse(fs.readFileSync(trayJson, 'utf8'))).toEqual({
			min: true,
			close: false,
			ask: true
		});
	});
	test('a frame that is not the built page gets nothing and changes nothing', async () => {
		const { opt } = await load();
		for (const senderFrame of [{ url: 'https://evil.example/' }, null])
			expect(await opt({ senderFrame }, { min: true })).toBeNull();
		expect(await opt(fromPage, null)).toEqual({ min: false, close: false, ask: false });
	});
	test('only a registered extension is reached, never an inherited name', async () => {
		const { tray, opt } = await load();
		const fn = vi.fn(() => 'answered');
		tray.extend('mine', fn);
		expect(await opt(fromPage, { __x: 'mine', v: { a: 1 } })).toBe('answered');
		expect(fn).toHaveBeenCalledWith({ a: 1 }, fromPage.sender);
		for (const __x of ['__proto__', 'constructor', 'toString', 'nope', 5])
			expect(await opt(fromPage, { __x, v: 1 })).toBeNull();
	});
	test('appdir: run from the source (not built) there is no app folder to show', async () => {
		const { opt } = await load();
		expect(await opt(fromPage, { __x: 'appdir', v: 'open' })).toEqual({ dir: '' });
	});
});

describe('the window’s place', () => {
	const saved = (over: Record<string, unknown> = {}) => ({
		b: { x: 100, y: 50, width: 800, height: 600 },
		max: false,
		display: '7',
		db: MONITOR.bounds,
		...over
	});
	test('is put back on the same monitor, at the same place and size', async () => {
		const { w } = await load({ window: saved() });
		expect(w.setBoundsCalls).toEqual([{ x: 100, y: 50, width: 800, height: 600 }]);
	});
	test('is kept inside the monitor’s work area, and no smaller than the window allows', async () => {
		const { w } = await load({
			window: saved({ b: { x: 1800, y: -40, width: 5000, height: 100 } })
		});
		expect(w.setBoundsCalls).toEqual([{ x: 0, y: 0, width: 1920, height: 300 }]);
	});
	test('a maximized window is maximized again', async () => {
		const { w } = await load({ window: saved({ max: true }) });
		expect(w.maximizeCalls).toBe(1);
	});
	test('a monitor that is no longer there (or has another size) leaves the window where it opens', async () => {
		M.displays = [{ ...MONITOR, id: 8, bounds: { x: 1920, y: 0, width: 1280, height: 1024 } }];
		expect((await load({ window: saved() })).w.setBoundsCalls).toEqual([]);
		M.displays = [{ ...MONITOR, bounds: { x: 0, y: 0, width: 1280, height: 1024 } }];
		expect((await load({ window: saved() })).w.setBoundsCalls).toEqual([]);
	});
	test.each([
		['not JSON', '{broken'],
		['not an object', [1, 2]],
		['bounds that are not numbers', { ...saved(), b: { x: '1', y: 0, width: 800, height: 600 } }],
		['no bounds', { display: '7' }]
	])('a window.json that is %s is passed over', async (_what, window) => {
		const { w } = await load({ window });
		expect(w.setBoundsCalls).toEqual([]);
		expect(w.maximizeCalls).toBe(0);
	});
	test('a move is saved half a second after the window stops moving', async () => {
		const { w } = await load();
		w.bounds = { x: 5, y: 6, width: 700, height: 500 };
		w.emit('move');
		await vi.advanceTimersByTimeAsync(400);
		w.emit('move');
		await vi.advanceTimersByTimeAsync(499);
		expect(fs.existsSync(windowJson)).toBe(false);
		await vi.advanceTimersByTimeAsync(1);
		await vi.waitFor(() => {
			expect(fs.existsSync(windowJson)).toBe(true);
		});
		expect(JSON.parse(fs.readFileSync(windowJson, 'utf8'))).toEqual({
			b: { x: 5, y: 6, width: 700, height: 500 },
			max: false,
			display: '7',
			db: MONITOR.bounds
		});
	});
	test('closing the window writes its place at once; a minimized one is not kept', async () => {
		const { w } = await load();
		w.emit('close');
		expect(JSON.parse(fs.readFileSync(windowJson, 'utf8'))).toMatchObject({ b: w.bounds });
		const second = await load();
		second.w.minimized = true;
		second.w.emit('close');
		expect(fs.existsSync(windowJson)).toBe(false);
	});
});

describe('quitting and the X', () => {
	test('"Ask before quitting" off: quits without a question', async () => {
		const { tray } = await load();
		expect(tray.okToQuit()).toBe(true);
		expect(M.ask).not.toHaveBeenCalled();
	});
	test('"Ask before quitting" on: the quit stops and asks; Cancel leaves it stopped', async () => {
		const { tray } = await load({ tray: { ask: true } });
		expect(tray.okToQuit()).toBe(false);
		await vi.waitFor(() => {
			expect(M.ask).toHaveBeenCalledOnce();
		});
		await Promise.resolve();
		expect(M.quit).not.toHaveBeenCalled();
		expect(tray.okToQuit()).toBe(false); // asked again next time
		expect(M.ask).toHaveBeenCalledTimes(2);
	});
	test('Quit quits, and that quit is not asked again', async () => {
		const { tray } = await load({ tray: { ask: true } });
		M.ask.mockResolvedValueOnce({ response: 0, checkboxChecked: false });
		expect(tray.okToQuit()).toBe(false);
		await vi.waitFor(() => {
			expect(M.quit).toHaveBeenCalledOnce();
		});
		expect(tray.okToQuit()).toBe(true);
		expect(M.ask).toHaveBeenCalledOnce();
	});
	test('while the question is open, another quit waits without a second question', async () => {
		const { tray } = await load({ tray: { ask: true } });
		M.ask.mockReturnValueOnce(new Promise(() => {}));
		expect(tray.okToQuit()).toBe(false);
		expect(tray.okToQuit()).toBe(false);
		expect(M.ask).toHaveBeenCalledOnce();
	});
	test('the question: Quit is the default, Cancel (Esc, closing it) the cancel; the theme comes from the window', async () => {
		const { tray, w } = await load({ tray: { ask: true } });
		tray.okToQuit();
		expect(M.ask).toHaveBeenCalledWith(
			w,
			expect.objectContaining({
				message: 'Quit aGoldenHub?',
				buttons: ['Quit', 'Cancel'],
				defaultId: 0,
				cancelId: 1
			}),
			{ themeFrom: w }
		);
		w.visible = false;
		await vi.waitFor(() => {
			tray.okToQuit(); // asked again once the first is answered
			expect(M.ask).toHaveBeenCalledTimes(2);
		});
		expect(M.ask).toHaveBeenLastCalledWith(null, expect.anything(), { themeFrom: w }); // hidden: no parent
	});
	test('Windows shutting down never asks', async () => {
		const { tray, w } = await load({ tray: { ask: true } });
		w.emit('session-end');
		expect(tray.okToQuit()).toBe(true);
		expect(M.ask).not.toHaveBeenCalled();
	});
	test('"Close to the tray" off: the X closes', async () => {
		const { tray } = await load();
		expect(tray.close()).toBe(false);
		expect(M.trays).toHaveLength(0);
	});
	test('"Close to the tray" on: the X hides into the hub’s icon, or one made then as a last resort', async () => {
		expect((await load({ tray: { close: true } }, { tray: () => ({}) })).tray.close()).toBe(true);
		expect(M.trays).toHaveLength(0); // never beside the hub's own
		expect((await load({ tray: { close: true } })).tray.close()).toBe(true);
		expect(M.trays).toHaveLength(1);
	});
	test('"Minimize to the tray": minimizing hides the window only when it is on', async () => {
		const off = await load({}, { tray: () => ({}) });
		off.w.emit('minimize');
		expect(off.w.hidden).toBe(false);
		const on = await load({ tray: { min: true } }, { tray: () => ({}) });
		on.w.emit('minimize');
		expect(on.w.hidden).toBe(true);
	});
});

describe('lastResortIcon (an app without its own tray icon)', () => {
	test('a tray switch alone makes no icon; hiding the window into the tray makes one then', async () => {
		fs.rmSync(userData, { recursive: true, force: true });
		fs.mkdirSync(userData, { recursive: true });
		fs.writeFileSync(trayJson, JSON.stringify({ close: true }));
		vi.resetModules();
		M.handlers.clear();
		const tray = await import('../../src/shell/tray.js');
		await tray.prepare();
		const w = new FakeWindow();
		// eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- a stand-in: no Electron in tests
		tray.attach(w as unknown as Electron.BrowserWindow, {
			name: 'aGoldenX',
			pageUrl: PAGE_URL,
			icon: '',
			lastResortIcon: true
		});
		expect(M.trays).toHaveLength(0);
		expect(tray.close()).toBe(true);
		expect(M.trays).toHaveLength(1);
	});
});
