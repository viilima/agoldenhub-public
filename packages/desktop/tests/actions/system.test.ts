// The system's own app lists: Start menu shortcuts (Windows), app-menu and autostart entries (Linux).
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import type { App } from '../../src/base/index.js';

const { root } = await vi.hoisted(async () => {
	const { tempDir, writeCatalog } = await import('../support/fixtures.js');
	const root = tempDir();
	writeCatalog(`${root}/page`);
	process.env.HOME = `${root}/home`;
	return { root };
});
const M = vi.hoisted(() => ({
	menuAdd: vi.fn<(a: App, file: string, png: Buffer | null) => Promise<boolean>>(),
	menuRemove: vi.fn<(file: string) => Promise<void>>(),
	autostart: vi.fn<(name: string, file: string, on: boolean, args: string[]) => Promise<void>>(),
	startAtSignIn: vi.fn<(name: string, file: string, on: boolean) => Promise<void>>(),
	findExe: vi.fn<(a: App) => Promise<string>>()
}));
vi.mock('electron', async () => (await import('../support/fixtures.js')).electronStub(root));
vi.mock('../../src/base/index.js', async (load) => ({
	...(await load<typeof import('../../src/base/index.js')>()),
	UI_BUILD: `${root}/page`,
	APP_ICONS: `${root}/page/apps`,
	LNX: true
}));
vi.mock('../../src/platform/index.js', async (load) => {
	const real = await load<typeof import('../../src/platform/index.js')>();
	return {
		...real,
		startAtSignIn: M.startAtSignIn,
		linux: { ...real.linux, menuAdd: M.menuAdd, menuRemove: M.menuRemove, autostart: M.autostart }
	};
});
vi.mock('../../src/core/index.js', async (load) => ({
	...(await load<typeof import('../../src/core/index.js')>()),
	findExe: M.findExe
}));

const S = await import('../../src/actions/system.js');
const { D, loadCatalog } = await import('../../src/core/index.js');

const app = (name: string): App => ({ key: 'k', name, icon: '', desc: '', repo: 'r', on: [] });
const usual = (file: string): string => path.join(root, 'home', 'Applications', file);
beforeAll(async () => {
	await loadCatalog();
	fs.mkdirSync(path.join(root, 'page', 'apps'), { recursive: true });
	fs.writeFileSync(path.join(root, 'page', 'apps', 'timer.png'), 'png');
});
beforeEach(() => {
	vi.clearAllMocks();
	M.menuAdd.mockResolvedValue(true);
	M.menuRemove.mockResolvedValue();
	M.autostart.mockResolvedValue();
	M.startAtSignIn.mockResolvedValue();
	M.findExe.mockResolvedValue('');
	D.menu = false;
	D.startup = false;
});
afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});

describe('shortcutPath', () => {
	test("is in the user's Start menu, aGolden folder, named after the app", () => {
		expect(S.shortcutPath(app('aGoldenTimer'))).toBe(
			path.join(
				root,
				'appData',
				'Microsoft',
				'Windows',
				'Start Menu',
				'Programs',
				'aGolden',
				'aGoldenTimer.lnk'
			)
		);
	});
	test('characters a file name cannot have are dropped, so a name can never point elsewhere', () => {
		const p = S.shortcutPath(app('..\\..\\x/y:z*?"<>|'));
		expect(path.basename(p)).toBe('....xyz.lnk');
		expect(path.dirname(p)).toBe(
			path.join(root, 'appData', 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'aGolden')
		);
	});
});

test('iconPng: the app’s icon, or null when it has none', async () => {
	expect(String(await S.iconPng('timer'))).toBe('png');
	expect(await S.iconPng('nope')).toBeNull();
});

describe('applyMenu (Linux)', () => {
	test('on: each app found gets its entry (with its icon); one not found has its entry removed', async () => {
		D.menu = true;
		M.findExe.mockImplementation((a) =>
			Promise.resolve(a.key === 'timer' ? '/x/aGoldenTimer.AppImage' : '')
		);
		await S.applyMenu();
		expect(M.menuAdd).toHaveBeenCalledOnce();
		expect(M.menuAdd).toHaveBeenCalledWith(
			expect.objectContaining({ key: 'timer' }),
			'/x/aGoldenTimer.AppImage',
			Buffer.from('png')
		);
		expect(M.menuRemove).not.toHaveBeenCalled(); // the timer is the only app with a Linux file
	});
	test('off: every entry goes, where the app is or would be', async () => {
		M.findExe.mockResolvedValue('/x/aGoldenTimer.AppImage');
		await S.applyMenu();
		expect(M.menuAdd).not.toHaveBeenCalled();
		expect(M.menuRemove).toHaveBeenCalledWith('/x/aGoldenTimer.AppImage');
		M.menuRemove.mockClear();
		M.findExe.mockResolvedValue('');
		await S.applyMenu();
		expect(M.menuRemove).toHaveBeenCalledWith(usual('aGoldenTimer.AppImage'));
	});
});

describe('startMenuShortcut and applyStartup (Linux)', () => {
	test('a new install gets an app-menu entry only when "Add apps to the app menu" is on', async () => {
		const timer = app('aGoldenTimer');
		await S.startMenuShortcut(timer, '/x/T.AppImage');
		expect(M.menuAdd).not.toHaveBeenCalled();
		D.menu = true;
		await S.startMenuShortcut(timer, '/x/T.AppImage');
		expect(M.menuAdd).toHaveBeenCalledWith(timer, '/x/T.AppImage', null);
	});
	// started hidden (--hidden) is the kit's part: packages/desktop-kit/tests/platform/startup.test.ts
	test('"Start when I sign in" follows the setting', async () => {
		D.startup = true;
		await S.applyStartup();
		expect(M.startAtSignIn).toHaveBeenCalledWith('aGoldenHub', '', true);
	});
});
