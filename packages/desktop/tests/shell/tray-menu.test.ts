// The tray icon's menu, drawn from the last status: updates, recent apps, Quit, and "Check for updates".
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { MenuItemConstructorOptions } from 'electron';
import type { AppStatus, Status } from '../../src/base/index.js';

const M = vi.hoisted(() => ({
	menus: [] as MenuItemConstructorOptions[][],
	notes: [] as { title: string; body: string }[],
	trayOn: new Map<string, () => void>(),
	quit: vi.fn(),
	lastUsed: vi.fn<(a: { key: string }) => Promise<number>>(),
	noteOpened: vi.fn<(key: string) => void>(),
	pageRun: vi.fn<(js: string) => Promise<unknown>>(),
	status: vi.fn<(fresh?: boolean) => Promise<Status>>(),
	launch: vi.fn<(file: string) => Promise<void>>(),
	showWindow: vi.fn(),
	okToQuit: vi.fn<() => boolean>()
}));
vi.mock('electron', () => ({
	app: { quit: M.quit },
	Menu: {
		buildFromTemplate: (t: MenuItemConstructorOptions[]) => {
			M.menus.push(t);
			return {};
		}
	},
	nativeImage: { createFromBuffer: () => ({ resize: () => ({}) }) },
	Notification: class {
		constructor(private o: { title: string; body: string }) {}
		show(): void {
			M.notes.push(this.o);
		}
	},
	shell: { openPath: () => Promise.resolve('') },
	Tray: class {
		setToolTip(): void {}
		setContextMenu(): void {}
		on(name: string, fn: () => void): void {
			M.trayOn.set(name, fn);
		}
	}
}));
vi.mock('../../src/base/index.js', async (load) => ({
	...(await load<typeof import('../../src/base/index.js')>()),
	LNX: true
}));
vi.mock('../../src/core/index.js', async () => {
	const { EventEmitter: Emitter } = await import('node:events');
	return {
		APPS: [],
		events: new Emitter(),
		lastUsed: M.lastUsed,
		noteOpened: M.noteOpened,
		pageRun: M.pageRun,
		refreshPage: () => Promise.resolve(),
		status: M.status,
		ulog: () => {}
	};
});
vi.mock('../../src/platform/index.js', () => ({ linux: { launch: M.launch } }));
vi.mock('../../src/actions/index.js', () => ({ iconPng: () => Promise.resolve(null) }));
vi.mock('../../src/shell/tray-icon.js', () => ({ trayIcon: () => ({}) }));
vi.mock('../../src/shell/window.js', () => ({ showWindow: M.showWindow }));
vi.mock('@agoldenhub/electron', async (load) => ({
	...(await load<typeof import('@agoldenhub/electron')>()),
	okToQuit: M.okToQuit
}));

const { state } = await import('../../src/base/index.js');
const { events } = await import('../../src/core/index.js');
const { createTray } = await import('../../src/shell/tray-menu.js');

/** an app as status() gives it, with what the menu reads */
const entry = (key: string, over: Partial<AppStatus> = {}): AppStatus =>
	({
		key,
		name: `App ${key}`,
		here: true,
		installed: true,
		updatable: false,
		version: '1.0',
		latest: '1.0.0',
		path: `/apps/${key}.AppImage`,
		...over
	}) as AppStatus;
/** waits until `check` passes, looking often (the menu is drawn within a few ticks) */
const soon = (check: () => void): Promise<void> => vi.waitFor(check, { interval: 1 });
/** the menu drawn next, once it is drawn */
async function nextMenu(draw: () => void): Promise<MenuItemConstructorOptions[]> {
	const n = M.menus.length;
	draw();
	await soon(() => {
		expect(M.menus.length).toBeGreaterThan(n);
	});
	return M.menus.at(-1) ?? [];
}
const labels = (menu: MenuItemConstructorOptions[]): string[] => menu.map((i) => i.label ?? '-');
const item = (menu: MenuItemConstructorOptions[], label: string): MenuItemConstructorOptions => {
	const found = menu.find((i) => i.label === label);
	if (!found) throw new Error(`no "${label}" in ${labels(menu).join(' | ')}`);
	return found;
};
const click = (i: MenuItemConstructorOptions): void => {
	(i.click as () => void)();
};
const redraw = (): void => {
	events.emit('apps');
};

let created = false;
beforeEach(() => {
	vi.clearAllMocks();
	M.lastUsed.mockResolvedValue(0);
	M.pageRun.mockResolvedValue(undefined);
	M.launch.mockResolvedValue();
	M.okToQuit.mockReturnValue(true);
	state.quitting = false;
	state.lastApps = [];
	if (!created) {
		created = true;
		createTray();
	}
});

describe('the menu', () => {
	test('with nothing to update it says so, and always ends with Quit', async () => {
		state.lastApps = [entry('timer')];
		const menu = await nextMenu(redraw);
		expect(labels(menu)).toEqual(
			expect.arrayContaining([
				'Open aGoldenHub',
				'Check for updates',
				'Everything is up to date',
				'Quit'
			])
		);
		expect(menu.at(-1)?.label).toBe('Quit');
	});
	test('each app with an update has its own line, and "Update all" counts them', async () => {
		state.lastApps = [
			entry('timer', { updatable: true, version: '1.2', latest: 'v1.3.0' }),
			entry('notes', { updatable: true }),
			entry('other')
		];
		const menu = await nextMenu(redraw);
		expect(labels(menu)).toContain('Update all (2)');
		expect(labels(menu)).toContain('    Update App timer  1.2 → 1.3');
		expect(labels(menu)).not.toContain('Everything is up to date');
		click(item(menu, 'Update all (2)'));
		expect(M.showWindow).toHaveBeenCalled();
		expect(M.pageRun).toHaveBeenLastCalledWith('updateAll()');
	});
	test("an app's key reaches the page as a JSON string, never as code", async () => {
		state.lastApps = [entry('x");evil("', { name: 'Odd', updatable: true })];
		const menu = await nextMenu(redraw);
		click(item(menu, '    Update Odd  1.0 → 1.0'));
		expect(M.pageRun).toHaveBeenLastCalledWith('install("x\\");evil(\\"")');
	});
	test('"Recent apps": the four most recently used installed apps, newest first, opened from the menu', async () => {
		const used: Record<string, number> = { a: 5, b: 50, c: 1, d: 30, e: 20, hub: 99 };
		M.lastUsed.mockImplementation((a) => Promise.resolve(used[a.key] ?? 0));
		state.lastApps = [
			...['a', 'b', 'c', 'd', 'e', 'hub'].map((k) => entry(k)),
			entry('notHere', { here: false }),
			entry('notInstalled', { installed: false })
		];
		const menu = await nextMenu(redraw);
		const recent = labels(menu).slice(labels(menu).indexOf('Recent apps') + 1, -2);
		expect(recent).toEqual(['App b', 'App d', 'App e', 'App a']);
		click(item(menu, 'App d'));
		expect(M.noteOpened).toHaveBeenCalledWith('d');
		expect(M.launch).toHaveBeenCalledWith('/apps/d.AppImage');
	});
	test('Quit asks first when "Ask before quitting" is on, and Cancel keeps the app', async () => {
		const menu = await nextMenu(redraw);
		M.okToQuit.mockReturnValueOnce(false);
		click(item(menu, 'Quit'));
		expect(M.quit).not.toHaveBeenCalled();
		expect(state.quitting).toBe(false);
		click(item(menu, 'Quit'));
		expect(M.quit).toHaveBeenCalledOnce();
		expect(state.quitting).toBe(true);
	});
});

describe('Check for updates', () => {
	const check = async (apps: AppStatus[]): Promise<{ title: string; body: string }> => {
		M.status.mockResolvedValueOnce({ apps } as Status);
		const menu = await nextMenu(redraw);
		const n = M.notes.length;
		click(item(menu, 'Check for updates'));
		await soon(() => {
			expect(M.notes.length).toBeGreaterThan(n);
		});
		expect(M.status).toHaveBeenCalledWith(true);
		return M.notes.at(-1) ?? { title: '', body: '' };
	};
	test('one update names the app', async () => {
		expect((await check([entry('timer', { updatable: true, latest: 'v2.0.0' })])).title).toBe(
			'App timer has an update'
		);
	});
	test('several updates are counted and listed', async () => {
		const n = await check([
			entry('a', { updatable: true, latest: '2.0.0' }),
			entry('b', { updatable: true, latest: '3.1.0' })
		]);
		expect(n.title).toBe('2 apps have updates');
		expect(n.body).toBe('App a 2.0, App b 3.1. Right-click the aGoldenHub icon to update.');
	});
	test('none: everything is up to date', async () => {
		expect((await check([entry('a')])).title).toBe('Everything is up to date');
	});
	test('a check that fails posts nothing and the menu item comes back', async () => {
		M.status.mockRejectedValueOnce(new Error('offline'));
		const menu = await nextMenu(redraw);
		const n = M.notes.length;
		click(item(menu, 'Check for updates'));
		await soon(() => {
			expect(labels(M.menus.at(-1) ?? [])).toContain('Check for updates');
		});
		expect(M.notes).toHaveLength(n);
	});
});

test('the icon: a click shows the window', () => {
	M.trayOn.get('click')?.();
	expect(M.showWindow).toHaveBeenCalledOnce();
});
