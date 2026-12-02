// An app's one window: the kit's own parts (secureWindow, the tray options) are stand-ins; what appWindow wires is real.
import { EventEmitter } from 'node:events';
import { beforeEach, describe, expect, test, vi } from 'vitest';

class FakeWindow extends EventEmitter {
	visible = true;
	minimized = false;
	destroyed = false;
	loadFile = vi.fn(() => Promise.resolve());
	hide = vi.fn();
	show = vi.fn();
	focus = vi.fn();
	restore = vi.fn();
	isVisible = (): boolean => this.visible;
	isMinimized = (): boolean => this.minimized;
	isDestroyed = (): boolean => this.destroyed;
}
const M = vi.hoisted(() => ({
	/** the windows secureWindow made, newest last */
	made: [] as FakeWindow[],
	secureWindow: vi.fn(),
	attach: vi.fn(),
	extend: vi.fn(),
	wantsTray: vi.fn(() => false),
	okToQuit: vi.fn(() => true),
	startsAtSignIn: vi.fn(() => Promise.resolve(false)),
	startAtSignIn: vi.fn(() => Promise.resolve())
}));
vi.mock('electron', () => ({ app: { isPackaged: false }, shell: { openPath: vi.fn() } }));
vi.mock('../../src/shell/window.js', () => ({ secureWindow: M.secureWindow }));
vi.mock('../../src/shell/tray.js', () => ({
	attach: M.attach,
	extend: M.extend,
	close: M.wantsTray,
	okToQuit: M.okToQuit,
	tuck: vi.fn()
}));
vi.mock('../../src/platform/index.js', () => ({
	homeDir: () => '/home/me/aGolden/aGoldenX',
	startAtSignIn: M.startAtSignIn,
	startsAtSignIn: M.startsAtSignIn
}));

const { appWindow } = await import('../../src/shell/app-window.js');

const state: Parameters<typeof appWindow>[0]['state'] = { win: null, quitting: false };
const onClosed = vi.fn();
const make = () =>
	appWindow({
		name: 'aGoldenX',
		icon: '/icon.png',
		pageFile: () => '/app/page/index.html',
		pageUrl: () => 'file:///app/page/index.html',
		ownFile: () => Promise.resolve('/apps/aGoldenX.AppImage'),
		state,
		size: { width: 800, height: 600, minWidth: 300, minHeight: 400 },
		onClosed
	});

beforeEach(() => {
	vi.clearAllMocks();
	state.win = null;
	state.quitting = false;
	M.made.length = 0;
	M.secureWindow.mockImplementation(() => {
		const w = new FakeWindow();
		M.made.push(w);
		return w;
	});
});

describe('appWindow', () => {
	test('the window gets the size, the page, the tray options with Start at sign-in and the Danger zone on its folder', async () => {
		make().create();
		const w = M.made[0] as FakeWindow;
		expect(M.secureWindow.mock.calls[0]?.[0]).toMatchObject({
			width: 800,
			title: 'aGoldenX',
			pageUrl: 'file:///app/page/index.html'
		});
		expect(w.loadFile).toHaveBeenCalledWith('/app/page/index.html');
		const opts = M.attach.mock.calls[0]?.[1] as {
			danger: { home: () => string };
			startAtSignIn: { set: (on: boolean) => Promise<void> };
		};
		expect(opts.danger.home()).toBe('/home/me/aGolden/aGoldenX');
		await opts.startAtSignIn.set(true);
		expect(M.startAtSignIn).toHaveBeenCalledWith('aGoldenX', '/apps/aGoldenX.AppImage', true);
		expect(M.extend.mock.calls[0]?.[0]).toBe('appdir');
	});
	test('the X hides it when "Close to the system tray" is on', () => {
		make().create();
		const w = M.made[0] as FakeWindow;
		M.wantsTray.mockReturnValueOnce(true);
		const e = { preventDefault: vi.fn() };
		w.emit('close', e);
		expect([e.preventDefault.mock.calls.length, w.hide.mock.calls.length]).toEqual([1, 1]);
	});
	test('"Ask before quitting" answered No keeps it open', () => {
		make().create();
		const w = M.made[0] as FakeWindow;
		M.okToQuit.mockReturnValueOnce(false);
		const e = { preventDefault: vi.fn() };
		w.emit('close', e);
		expect(e.preventDefault).toHaveBeenCalled();
	});
	test('closed: forgotten, and the app hears it', () => {
		make().create();
		const w = M.made[0] as FakeWindow;
		w.emit('closed');
		expect([state.win, onClosed.mock.calls.length]).toEqual([null, 1]);
	});
	test('show brings a minimized window back, or makes it again once closed', () => {
		const app = make();
		app.create();
		const w = M.made[0] as FakeWindow;
		w.minimized = true;
		app.show();
		expect([w.restore.mock.calls.length, w.focus.mock.calls.length]).toEqual([1, 1]);
		w.destroyed = true;
		app.show();
		expect(M.secureWindow).toHaveBeenCalledTimes(2);
	});
});
