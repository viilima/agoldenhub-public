import { beforeEach, expect, test, vi } from 'vitest';
import type { BrowserWindow } from 'electron';

const handlers = vi.hoisted(() => new Map<string, (...args: unknown[]) => unknown>());
vi.mock('electron', () => ({
	app: { getVersion: () => '1.4.0' },
	ipcMain: {
		handle: (channel: string, fn: (...args: unknown[]) => unknown) => handlers.set(channel, fn)
	}
}));
const { callTable, raise, registerCalls } = await import('../src/calls.js');

/** a window that remembers what was done to it */
function fakeWindow(start: { max?: boolean; min?: boolean; shown?: boolean } = {}) {
	const s = {
		max: false,
		min: false,
		shown: true,
		top: false,
		bounds: { x: 1, y: 2, width: 3, height: 4 },
		...start
	};
	const w = {
		isDestroyed: () => false,
		isMaximized: () => s.max,
		isMinimized: () => s.min,
		isVisible: () => s.shown,
		getNormalBounds: () => s.bounds,
		show: () => (s.shown = true),
		hide: () => (s.shown = false),
		restore: () => (s.min = false),
		minimize: () => (s.min = true),
		maximize: () => (s.max = true),
		unmaximize: () => (s.max = false),
		focus: () => undefined,
		setAlwaysOnTop: (on: boolean) => (s.top = on),
		setBounds: (b: typeof s.bounds) => (s.bounds = b)
	};
	return { s, win: w as unknown as BrowserWindow };
}

beforeEach(() => {
	handlers.clear();
});

test('raise brings a minimized, hidden window up, maximized and on top, then puts it back as it was', () => {
	const { s, win } = fakeWindow({ min: true, shown: false });
	raise(win, true);
	expect(s).toMatchObject({ max: true, min: false, shown: true, top: true });
	raise(win, false);
	expect(s).toMatchObject({ max: false, min: true, shown: false, top: false });
});

test('raising twice keeps the first "before"; lowering without raising does nothing', () => {
	const { s, win } = fakeWindow({ max: true });
	raise(win, false);
	expect(s.top).toBe(false);
	raise(win, true);
	raise(win, true);
	raise(win, false);
	expect(s).toMatchObject({ max: true, top: false, shown: true });
	// no window (yet, or any more): nothing to raise
	expect(() => {
		raise(null, true);
	}).not.toThrow();
});

test('info says what this host can do', () => {
	expect(callTable(() => null).info?.({})).toEqual({
		platform: process.platform,
		version: '1.4.0',
		can: ['raise']
	});
});

test('the timer channel answers only the page itself, through the router', async () => {
	const { s, win } = fakeWindow();
	registerCalls('http://localhost:47813/', () => win);
	const handle = handlers.get('timer');
	const from = (url: string) => ({ senderFrame: { url } });
	expect(await handle?.(from('http://evil.example/'), 'raise', { on: true })).toEqual({
		error: 'Not allowed'
	});
	expect(s.top).toBe(false);
	expect(await handle?.(from('http://localhost:47813/#set'), 'raise', { on: true })).toEqual({});
	expect(s.top).toBe(true);
	expect(await handle?.(from('http://localhost:47813/'), 'constructor', {})).toEqual({
		error: 'Not found'
	});
});
