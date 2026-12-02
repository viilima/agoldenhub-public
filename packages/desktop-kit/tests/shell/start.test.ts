// startApp(): the order of the start, the window it opens, the X and the quit. Electron, the platform layer and the
// tray are stand-ins that record what was asked of them.
import { EventEmitter } from 'node:events';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { AppState } from '../../src/shell/start.js';

type Handler = (...args: unknown[]) => unknown;
/** the parts of a BrowserWindow start.ts uses */
class FakeWindow extends EventEmitter {
	options: Record<string, unknown>;
	loaded = '';
	hidden = false;
	constructor(options: Record<string, unknown>) {
		super();
		this.options = options;
	}
	loadFile = (f: string): Promise<void> => {
		this.loaded = f;
		return Promise.resolve();
	};
	hide = (): void => {
		this.hidden = true;
	};
	isDestroyed = (): boolean => false;
	isMinimized = (): boolean => false;
	isVisible = (): boolean => true;
	restore = (): void => {};
	show = (): void => {};
	focus = (): void => {};
}
const M = vi.hoisted(() => ({
	steps: [] as string[],
	on: new Map<string, Handler>(),
	ready: Promise.resolve(),
	quit: vi.fn(),
	claimed: true,
	wantsTray: false,
	okToQuit: true,
	attach: vi.fn(),
	extend: vi.fn(),
	written: Promise.resolve(),
	windows: [] as unknown[]
}));
vi.mock('electron', () => ({
	app: {
		on: (name: string, fn: Handler) => M.on.set(name, fn),
		whenReady: () => M.ready,
		quit: M.quit,
		setAppUserModelId: (id: string) => M.steps.push(`id ${id}`),
		isPackaged: false
	},
	shell: {}
}));
vi.mock('../../src/platform/index.js', () => ({
	claim: (_app: unknown, name: string) => {
		M.steps.push(`claim ${name}`);
		return M.claimed;
	},
	homeDir: () => '/home/me/aGolden/aGoldenX',
	ownFile: () => Promise.resolve(''),
	setupHome: () => M.steps.push('setupHome'),
	startAtSignIn: () => Promise.resolve(),
	startsAtSignIn: () => Promise.resolve(false)
}));
vi.mock('../../src/shell/app.js', () => ({
	noSpellcheck: () => M.steps.push('noSpellcheck'),
	textSizeKeys: () => M.steps.push('textSizeKeys')
}));
vi.mock('../../src/shell/tray.js', () => ({
	attach: M.attach,
	close: () => M.wantsTray,
	extend: M.extend,
	okToQuit: () => M.okToQuit,
	prepare: () => {
		M.steps.push('prepare');
		return Promise.resolve();
	},
	trayWritten: () => M.written,
	tuck: () => {}
}));
vi.mock('../../src/shell/window.js', () => ({
	secureWindow: (options: Record<string, unknown>) => {
		M.steps.push('window');
		const w = new FakeWindow(options);
		M.windows.push(w);
		return w;
	}
}));

const { startApp } = await import('../../src/shell/start.js');
const state: AppState = { win: null, quitting: false };
const onWillQuit = vi.fn();
const start = (tidy = true): boolean =>
	startApp({
		name: 'aGoldenX',
		appId: 'com.example.x',
		icon: '/app/icon.png',
		pageFile: () => '/app/page/index.html',
		window: { width: 480, webPreferences: { backgroundThrottling: false } },
		state,
		registerCalls: () => M.steps.push('registerCalls'),
		...(tidy ? { onWillQuit } : {})
	});
/** starts the app and waits for its window */
async function started(tidy = true): Promise<FakeWindow> {
	expect(start(tidy)).toBe(true);
	await vi.waitFor(() => {
		expect(M.windows).toHaveLength(1);
	});
	const w = M.windows[0];
	if (!(w instanceof FakeWindow)) throw new Error('no window');
	return w;
}
const closing = (w: FakeWindow): boolean => {
	let stopped = false;
	w.emit('close', { preventDefault: () => (stopped = true) });
	return stopped;
};

beforeEach(() => {
	M.steps.length = 0;
	M.on.clear();
	M.windows.length = 0;
	M.claimed = true;
	M.wantsTray = false;
	M.okToQuit = true;
	M.quit.mockClear();
	M.attach.mockClear();
	onWillQuit.mockClear();
	state.win = null;
	state.quitting = false;
});

describe('startApp', () => {
	test('the folder first, then one copy, the id and the calls; the window once tray.json is read', async () => {
		await started();
		expect(M.steps).toEqual([
			'setupHome',
			'noSpellcheck',
			'textSizeKeys',
			'claim aGoldenX',
			'id com.example.x',
			'registerCalls',
			'prepare',
			'window'
		]);
	});
	test('another copy open: nothing else starts', () => {
		M.claimed = false;
		expect(start()).toBe(false);
		expect(M.steps).toEqual(['setupHome', 'noSpellcheck', 'textSizeKeys', 'claim aGoldenX']);
		expect(M.on.size).toBe(0);
	});
	test("the window: the app's options, its name, icon, the kit's preload and the page's file:// URL", async () => {
		const w = await started();
		expect(w.options).toMatchObject({
			width: 480,
			webPreferences: { backgroundThrottling: false },
			title: 'aGoldenX',
			icon: '/app/icon.png',
			pageUrl: 'file:///app/page/index.html',
			show: true
		});
		expect(w.loaded).toBe('/app/page/index.html');
		expect(state.win).toBe(w);
		expect(M.attach.mock.calls[0]?.[0]).toBe(w);
		expect(M.attach.mock.calls[0]?.[1]).toMatchObject({
			name: 'aGoldenX',
			pageUrl: 'file:///app/page/index.html',
			danger: { beforeExit: onWillQuit }
		});
		expect(M.extend).toHaveBeenCalledWith('appdir', expect.any(Function));
	});
	test('without onWillQuit: no will-quit and no beforeExit', async () => {
		await started(false);
		expect(M.on.has('will-quit')).toBe(false);
		expect(M.attach.mock.calls[0]?.[1]).toMatchObject({ danger: {} });
		expect(M.attach.mock.calls[0]?.[1]).not.toHaveProperty('danger.beforeExit');
	});
	test('the X: hidden with Close to the tray, stopped by a Cancel, let through on the way out', async () => {
		const w = await started();
		M.wantsTray = true;
		expect(closing(w)).toBe(true);
		expect(w.hidden).toBe(true);
		M.wantsTray = false;
		M.okToQuit = false;
		expect(closing(w)).toBe(true);
		M.okToQuit = true;
		expect(closing(w)).toBe(false);
		state.quitting = true;
		M.okToQuit = false;
		expect(closing(w)).toBe(false);
	});
	test('a closed window is forgotten; a second start opens a new one', async () => {
		const w = await started();
		w.emit('closed');
		expect(state.win).toBeNull();
		M.on.get('second-instance')?.();
		expect(M.windows).toHaveLength(2);
	});
	test("the quit waits for tray.json, then quits again; will-quit tidies the app's file", async () => {
		await started();
		const stop = vi.fn();
		M.on.get('before-quit')?.({ preventDefault: stop });
		expect(state.quitting).toBe(true);
		expect(stop).toHaveBeenCalledOnce();
		await vi.waitFor(() => {
			expect(M.quit).toHaveBeenCalledOnce();
		});
		M.on.get('before-quit')?.({ preventDefault: stop });
		expect(stop).toHaveBeenCalledOnce();
		M.on.get('will-quit')?.();
		expect(onWillQuit).toHaveBeenCalledOnce();
	});
});
