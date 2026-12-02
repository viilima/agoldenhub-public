import { describe, expect, test, vi } from 'vitest';

type Handler = (...args: unknown[]) => void;
/** a BrowserWindow stand-in that keeps what was asked of it */
const M = vi.hoisted(() => {
	const made: { options: Record<string, unknown>; on: Map<string, Handler>; open?: Handler }[] = [];
	const openExternal = vi.fn(() => Promise.resolve());
	class BrowserWindow {
		webContents;
		constructor(options: Record<string, unknown>) {
			const on = new Map<string, Handler>();
			const rec: (typeof made)[number] = { options, on };
			made.push(rec);
			this.webContents = {
				setWindowOpenHandler: (fn: Handler) => {
					rec.open = fn;
				},
				on: (name: string, fn: Handler) => on.set(name, fn),
				session: {
					setPermissionRequestHandler: (fn: Handler) => on.set('permission', fn),
					setPermissionCheckHandler: (fn: Handler) => on.set('check', fn)
				}
			};
		}
	}
	return { made, openExternal, BrowserWindow };
});
vi.mock('electron', () => ({
	BrowserWindow: M.BrowserWindow,
	shell: { openExternal: M.openExternal }
}));

const { secureWindow } = await import('../../src/shell/window.js');
const PAGE = 'file:///app/page/index.html';

const made = () => {
	secureWindow({
		width: 300,
		pageUrl: PAGE,
		preload: '/app/preload.cjs',
		webPreferences: { backgroundThrottling: false }
	});
	const rec = M.made.at(-1);
	if (!rec) throw new Error('no window');
	return rec;
};
const navigate = (h: Handler | undefined, url: string): boolean => {
	let stopped = false;
	h?.({ preventDefault: () => (stopped = true), url }, url);
	return stopped;
};

describe('secureWindow', () => {
	test('the security settings are always on; other options pass through', () => {
		const { options } = made();
		expect(options).toMatchObject({
			width: 300,
			webPreferences: {
				backgroundThrottling: false,
				preload: '/app/preload.cjs',
				contextIsolation: true,
				nodeIntegration: false,
				sandbox: true
			}
		});
		expect(options).not.toHaveProperty('pageUrl');
	});
	test('navigation stays inside the page, in the window, its frames and redirects', () => {
		const { on } = made();
		for (const name of ['will-navigate', 'will-frame-navigate', 'will-redirect']) {
			expect(navigate(on.get(name), `${PAGE}#/settings`)).toBe(false);
			expect(navigate(on.get(name), 'https://example.com/')).toBe(true);
			expect(navigate(on.get(name), 'file:///etc/passwd')).toBe(true);
		}
	});
	test('window.open is denied; a web link goes to the system browser', () => {
		const rec = made();
		expect(rec.open?.({ url: 'https://example.com/' })).toEqual({ action: 'deny' });
		expect(M.openExternal).toHaveBeenCalledWith('https://example.com/');
		M.openExternal.mockClear();
		expect(rec.open?.({ url: 'file:///etc/passwd' })).toEqual({ action: 'deny' });
		expect(M.openExternal).not.toHaveBeenCalled();
	});
	test('every permission is refused', () => {
		const { on } = made();
		const answer = vi.fn();
		on.get('permission')?.(null, 'media', answer);
		expect(answer).toHaveBeenCalledWith(false);
		expect(on.get('check')?.()).toBe(false);
	});
});
