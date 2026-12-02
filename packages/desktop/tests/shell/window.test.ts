// The window is where the untrusted page runs: what it may load, open, navigate to and ask for. BrowserWindow is a
// stand-in that keeps the handlers the window registers, so each can be called as Electron would.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

type Handler = (...args: unknown[]) => unknown;
const M = vi.hoisted(() => ({
	windows: [] as unknown[],
	openExternal: vi.fn<(url: string) => Promise<void>>(),
	refreshPage: vi.fn<() => Promise<unknown>>(),
	saveNow: vi.fn(),
	ulog: vi.fn<(line: string) => void>(),
	trayWantsClose: vi.fn<() => boolean>(),
	okToQuit: vi.fn<() => boolean>()
}));
vi.mock('electron', async () => {
	const { EventEmitter } = await import('node:events');
	class WebContents extends EventEmitter {
		openHandler: Handler | null = null;
		permissionRequest: Handler | null = null;
		permissionCheck: Handler | null = null;
		setWindowOpenHandler(fn: Handler): void {
			this.openHandler = fn;
		}
		session = {
			setPermissionRequestHandler: (fn: Handler) => {
				this.permissionRequest = fn;
			},
			setPermissionCheckHandler: (fn: Handler) => {
				this.permissionCheck = fn;
			}
		};
	}
	class BrowserWindow extends EventEmitter {
		webContents = new WebContents();
		shown = 0;
		hidden = false;
		constructor(public options: Record<string, unknown>) {
			super();
			M.windows.push(this);
		}
		loadFile(): Promise<void> {
			return Promise.resolve();
		}
		isDestroyed = (): boolean => false;
		isMaximized = (): boolean => false;
		isMinimized = (): boolean => false;
		isVisible = (): boolean => !this.hidden;
		show = (): void => {
			this.shown++;
			this.hidden = false;
		};
		hide = (): void => {
			this.hidden = true;
		};
		focus = (): void => {};
		restore = (): void => {};
		maximize = (): void => {};
	}
	return { BrowserWindow, shell: { openExternal: M.openExternal } };
});
vi.mock('../../src/core/index.js', () => ({
	refreshPage: M.refreshPage,
	saveNow: M.saveNow,
	ulog: M.ulog
}));
// the window's guards are the kit's real secureWindow (its own tests: packages/desktop-kit/tests/shell/window.test.ts);
// the tray switches are the kit's too, stood in for here
vi.mock('@agoldenhub/desktop-kit/shell', async (load) => ({
	...(await load<typeof import('@agoldenhub/desktop-kit/shell')>()),
	attach: () => {},
	close: M.trayWantsClose,
	okToQuit: M.okToQuit
}));

const { PRELOAD, state, UI_URL } = await import('../../src/base/index.js');
const { createWindow, showWindow } = await import('../../src/shell/window.js');

/** what the stand-in BrowserWindow above has: Electron's events, and what it was made with and asked to do */
interface Emits {
	emit: (name: string, ...args: unknown[]) => boolean;
}
interface FakeWindow extends Emits {
	options: { webPreferences: Record<string, unknown> };
	shown: number;
	hidden: boolean;
	webContents: Emits & {
		openHandler: Handler;
		permissionRequest: Handler;
		permissionCheck: Handler;
	};
}
/** the window made last */
const made = (): FakeWindow => {
	const w = M.windows.at(-1);
	if (!w) throw new Error('no window was made');
	return w as FakeWindow;
};
/** a navigation event: whether the handler stopped it */
const navigation = (url?: string) => {
	const e = { url, preventDefault: vi.fn() };
	return { e, stopped: () => e.preventDefault.mock.calls.length > 0 };
};

beforeEach(() => {
	vi.clearAllMocks();
	M.openExternal.mockResolvedValue();
	M.refreshPage.mockResolvedValue(undefined);
	M.trayWantsClose.mockReturnValue(false);
	M.okToQuit.mockReturnValue(true);
	M.windows.length = 0;
	state.win = null;
	state.quitting = false;
	createWindow();
});
afterEach(() => {
	vi.useRealTimers();
});

describe('what the page runs with', () => {
	test('isolated and sandboxed, with only the preload as its bridge', () => {
		expect(made().options.webPreferences).toEqual({
			preload: PRELOAD,
			contextIsolation: true,
			nodeIntegration: false,
			sandbox: true
		});
	});
	test('every permission request and check is refused', () => {
		const answer = vi.fn();
		made().webContents.permissionRequest(null, 'media', answer);
		expect(answer).toHaveBeenCalledWith(false);
		expect(made().webContents.permissionCheck(null, 'geolocation')).toBe(false);
	});
});

describe('window.open', () => {
	test('never opens a window; a web page goes to the system browser instead', () => {
		expect(made().webContents.openHandler({ url: 'https://github.com/x' })).toEqual({
			action: 'deny'
		});
		expect(M.openExternal).toHaveBeenCalledWith('https://github.com/x');
	});
	test.each(['file:///etc/passwd', 'javascript:alert(1)', 'ms-msdt:/id', 'not a url'])(
		'%s is denied and opened nowhere',
		(url) => {
			expect(made().webContents.openHandler({ url })).toEqual({ action: 'deny' });
			expect(M.openExternal).not.toHaveBeenCalled();
		}
	);
	test('a browser that fails to open is logged, never thrown', async () => {
		M.openExternal.mockRejectedValueOnce(new Error('no browser'));
		expect(made().webContents.openHandler({ url: 'https://x.example/' })).toEqual({
			action: 'deny'
		});
		await vi.waitFor(() => {
			expect(M.ulog).toHaveBeenCalledWith('open https://x.example/: no browser');
		});
	});
});

describe('navigation', () => {
	const own = `${UI_URL}#/settings`;
	test.each(['will-navigate', 'will-redirect'])('%s: the page’s own files only', (event) => {
		const ok = navigation();
		made().webContents.emit(event, ok.e, own);
		expect(ok.stopped()).toBe(false);
		for (const url of ['https://evil.example/', 'file:///etc/passwd', 'javascript:alert(1)']) {
			const bad = navigation();
			made().webContents.emit(event, bad.e, url);
			expect(bad.stopped()).toBe(true);
		}
	});
	test('will-frame-navigate: a frame inside the page is held to the same rule (its URL is on the event)', () => {
		const ok = navigation(own);
		made().webContents.emit('will-frame-navigate', ok.e);
		expect(ok.stopped()).toBe(false);
		const bad = navigation('https://evil.example/frame');
		made().webContents.emit('will-frame-navigate', bad.e);
		expect(bad.stopped()).toBe(true);
	});
});

describe('the X', () => {
	const closing = () => {
		const e = { preventDefault: vi.fn() };
		made().emit('close', e);
		return e.preventDefault.mock.calls.length > 0;
	};
	test('"Close to the tray": hides the window instead of quitting', () => {
		M.trayWantsClose.mockReturnValue(true);
		expect(closing()).toBe(true);
		expect(made().hidden).toBe(true);
	});
	test('"Ask before quitting" answered Cancel: the window stays', () => {
		M.okToQuit.mockReturnValue(false);
		expect(closing()).toBe(true);
		expect(made().hidden).toBe(false);
	});
	test('otherwise it closes; and once the app is quitting nothing holds it', () => {
		expect(closing()).toBe(false);
		state.quitting = true;
		M.trayWantsClose.mockReturnValue(true);
		M.okToQuit.mockReturnValue(false);
		expect(closing()).toBe(false);
	});
	test('Windows shutting down saves what is only in memory', () => {
		made().emit('session-end');
		expect(M.saveNow).toHaveBeenCalledOnce();
	});
});

test('coming back to the window looks at the apps again, at most once a minute', () => {
	vi.useFakeTimers({ toFake: ['Date'] });
	const t0 = Date.now();
	made().emit('focus');
	vi.setSystemTime(t0 + 59_000);
	made().emit('focus');
	expect(M.refreshPage).toHaveBeenCalledOnce();
	vi.setSystemTime(t0 + 61_000);
	made().emit('focus');
	expect(M.refreshPage).toHaveBeenCalledTimes(2);
});

test('showWindow brings the one window forward; it makes a new one only when there is none', () => {
	showWindow();
	expect(M.windows).toHaveLength(1);
	expect(made().shown).toBe(0); // visible already
	made().hidden = true;
	showWindow();
	expect(made().shown).toBe(1);
	state.win = null;
	showWindow();
	expect(M.windows).toHaveLength(2);
});
