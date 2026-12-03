// The app's own pop-up: a locked-down window of its own, whose answer is the same as dialog.showMessageBox's.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { isRecord } from '@agoldenhub/types';

const M = vi.hoisted(() => {
	type Listener = (...args: unknown[]) => void;
	/** a stand-in BrowserWindow: what it was made with, its listeners, what was done to it */
	class FakeWindow {
		static made: FakeWindow[] = [];
		on = (name: string, fn: Listener): void => {
			this.listeners.set(name, fn);
		};
		listeners = new Map<string, Listener>();
		contents = new Map<string, Listener>();
		destroyed = false;
		visible = false;
		url = '';
		size: [number, number] = [0, 0];
		openHandler: (() => unknown) | null = null;
		/** what the page this window shows keeps as its theme */
		saved: unknown = null;
		webContents = {
			on: (name: string, fn: Listener): void => {
				this.contents.set(name, fn);
			},
			setWindowOpenHandler: (fn: () => unknown): void => {
				this.openHandler = fn;
			},
			executeJavaScript: (): Promise<unknown> => Promise.resolve(this.saved)
		};
		constructor(public options: Record<string, unknown> = {}) {
			FakeWindow.made.push(this);
		}
		setMenu(): void {}
		loadURL(url: string): Promise<void> {
			this.url = url;
			return Promise.resolve();
		}
		isDestroyed(): boolean {
			return this.destroyed;
		}
		destroy(): void {
			this.destroyed = true;
			this.listeners.get('closed')?.();
		}
		isVisible(): boolean {
			return this.visible;
		}
		show(): void {
			this.visible = true;
		}
		focus(): void {}
		setContentSize(w: number, h: number): void {
			this.size = [w, h];
		}
		setPosition(): void {}
		getBounds(): { x: number; y: number; width: number; height: number } {
			return { x: 0, y: 0, width: 1000, height: 800 };
		}
		/** the page sets its title; true when the window's own title was kept */
		title(t: string): boolean {
			let kept = false;
			this.listeners.get('page-title-updated')?.(
				{
					preventDefault: () => {
						kept = true;
					}
				},
				t
			);
			return kept;
		}
		/** the pop-up made last */
		static last(): FakeWindow {
			const w = FakeWindow.made.at(-1);
			if (!w) throw new Error('no pop-up');
			return w;
		}
	}
	return {
		FakeWindow,
		ready: vi.fn(() => Promise.resolve()),
		native: vi.fn<(...args: unknown[]) => Promise<{ response: number; checkboxChecked: boolean }>>(
			() => Promise.resolve({ response: 0, checkboxChecked: true })
		),
		dark: true,
		permission: null as ((wc: unknown, p: string, cb: (ok: boolean) => void) => void) | null
	};
});
vi.mock('electron', () => ({
	app: { whenReady: M.ready },
	BrowserWindow: M.FakeWindow,
	dialog: { showMessageBox: M.native },
	nativeTheme: {
		get shouldUseDarkColors() {
			return M.dark;
		}
	},
	screen: {
		getCursorScreenPoint: () => ({ x: 0, y: 0 }),
		getDisplayNearestPoint: () => ({ workArea: { x: 0, y: 0, width: 1920, height: 1080 } })
	},
	session: {
		fromPartition: () => ({
			setPermissionRequestHandler: (fn: typeof M.permission) => {
				M.permission = fn;
			},
			setPermissionCheckHandler: () => {}
		})
	}
}));

const { box } = await import('../../src/platform/popup.js');
const { BrowserWindow } = await import('electron');
/** a window of the app whose page keeps `saved` as its theme (Electron's BrowserWindow is the stand-in here) */
const appWindow = (saved: unknown): Electron.BrowserWindow => {
	const w = new BrowserWindow();
	const fake = M.FakeWindow.made.pop();
	if (fake) fake.saved = saved;
	return w;
};
/** the options the page was handed (after the # of its URL) */
const handed = (w: InstanceType<typeof M.FakeWindow>): Record<string, unknown> => {
	const j: unknown = JSON.parse(decodeURIComponent(w.url.split('#')[1] ?? '{}'));
	return isRecord(j) ? j : {};
};
/** box() asked, and its window made */
async function opened(
	...args: Parameters<typeof box>
): Promise<{ answer: ReturnType<typeof box>; w: InstanceType<typeof M.FakeWindow> }> {
	const answer = box(...args);
	await vi.waitFor(() => {
		expect(M.FakeWindow.made.length).toBeGreaterThan(0);
	});
	const w = M.FakeWindow.last();
	await vi.waitFor(() => {
		expect(w.url).not.toBe('');
	});
	return { answer, w };
}
const QUESTION = {
	message: 'Quit aGoldenX?',
	buttons: ['Quit', 'Cancel'],
	defaultId: 0,
	cancelId: 1
};

beforeEach(() => {
	M.FakeWindow.made = [];
	M.dark = true;
	vi.clearAllMocks();
});

describe('the window', () => {
	test('waits for the app to be ready, then opens locked down: no Node, sandboxed, no preload, no dev tools', async () => {
		const { w } = await opened(null, QUESTION);
		expect(M.ready).toHaveBeenCalled();
		expect(w.options).toMatchObject({
			show: false,
			frame: false,
			alwaysOnTop: true,
			webPreferences: {
				sandbox: true,
				contextIsolation: true,
				nodeIntegration: false,
				devTools: false
			}
		});
		const prefs = w.options['webPreferences'];
		expect(prefs).not.toHaveProperty('preload');
		expect(w.url.startsWith('data:text/html;charset=utf-8,')).toBe(true);
	});
	test('it goes nowhere, opens nothing and is granted nothing', async () => {
		const { w } = await opened(null, QUESTION);
		let stopped = false;
		w.contents.get('will-navigate')?.({
			preventDefault: () => {
				stopped = true;
			}
		});
		expect(stopped).toBe(true);
		expect(w.openHandler?.()).toEqual({ action: 'deny' });
		const granted = vi.fn();
		M.permission?.({}, 'media', granted);
		expect(granted).toHaveBeenCalledWith(false);
	});
	test('with a parent: modal to it, not on top of everything', async () => {
		const { w } = await opened(appWindow('dark'), QUESTION);
		expect(w.options).toMatchObject({ modal: true });
		expect(w.options).not.toHaveProperty('alwaysOnTop');
	});
	test('shows once the page says how tall it is, and keeps its own title', async () => {
		const { w } = await opened(null, QUESTION);
		expect(w.visible).toBe(false);
		expect(w.title('size:300')).toBe(true);
		expect(w.visible).toBe(true);
		expect(w.size).toEqual([520, 300]);
	});
});

describe('the answer', () => {
	test('the button pressed and the box, as showMessageBox answers', async () => {
		const { answer, w } = await opened(null, { ...QUESTION, checkboxLabel: 'Also delete' });
		w.title('res:{"response":0,"checkboxChecked":true}');
		expect(await answer).toEqual({ response: 0, checkboxChecked: true });
		expect(w.destroyed).toBe(true);
	});
	test('a button that does not exist is Cancel', async () => {
		const { answer, w } = await opened(null, QUESTION);
		w.title('res:{"response":7,"checkboxChecked":false}');
		expect(await answer).toEqual({ response: 1, checkboxChecked: false });
	});
	test('closing the window is Cancel', async () => {
		const { answer, w } = await opened(null, QUESTION);
		w.destroy();
		expect(await answer).toEqual({ response: 1, checkboxChecked: false });
	});
	test('only the first answer counts', async () => {
		const { answer, w } = await opened(null, QUESTION);
		w.title('res:{"response":1,"checkboxChecked":false}');
		w.title('res:{"response":0,"checkboxChecked":false}');
		expect(await answer).toEqual({ response: 1, checkboxChecked: false });
	});
	test('a page that does not load: the system’s own message box asks instead', async () => {
		const { answer, w } = await opened(null, { ...QUESTION, checkboxLabel: 'Also' });
		w.contents.get('did-fail-load')?.({}, -2, 'failed', 'data:', true);
		expect(await answer).toEqual({ response: 0, checkboxChecked: true });
		expect(M.native.mock.calls[0]?.[0]).toMatchObject({
			message: 'Quit aGoldenX?',
			buttons: ['Quit', 'Cancel'],
			cancelId: 1,
			checkboxLabel: 'Also'
		});
	});
});

describe('the theme', () => {
	test.each([
		['light', 'light'],
		['amoled', 'amoled'],
		['dark', 'dark']
	])('the app’s page keeps %s: the pop-up is %s', async (saved, theme) => {
		const { w } = await opened(appWindow(saved), QUESTION);
		expect(handed(w)['theme']).toBe(theme);
	});
	test('anything else the page says is not a theme: the system’s light or dark', async () => {
		M.dark = false;
		const { w } = await opened(appWindow('<b>pink</b>'), QUESTION);
		expect(handed(w)['theme']).toBe('light');
	});
	test('no page to ask: the system’s light or dark', async () => {
		const { w } = await opened(null, QUESTION);
		expect(handed(w)['theme']).toBe('dark');
	});
	test('a hidden window can be asked instead of a parent', async () => {
		const { w } = await opened(null, QUESTION, { themeFrom: appWindow('amoled') });
		expect(handed(w)['theme']).toBe('amoled');
		expect(w.options).toMatchObject({ alwaysOnTop: true });
	});
});
