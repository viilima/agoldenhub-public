import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import type { MessageBoxOptions } from 'electron';

const { root, home } = await vi.hoisted(async () => {
	const { tempDir, writeCatalog } = await import('../support/fixtures.js');
	const root = tempDir();
	writeCatalog(`${root}/page`);
	// read when linux.ts loads: ~/Applications, the app menu and autostart folders
	process.env.HOME = `${root}/home`;
	process.env.XDG_DATA_HOME = `${root}/share`;
	process.env.XDG_CONFIG_HOME = `${root}/config`;
	return { root, home: `${root}/home` };
});
const M = vi.hoisted(() => ({
	/** the person's answer in the native dialog: 0 = Uninstall */
	box: vi.fn<(o: MessageBoxOptions) => Promise<{ response: number; checkboxChecked: boolean }>>(),
	closeGently: vi.fn<(exe: string) => Promise<boolean>>()
}));
vi.mock('electron', async () => {
	const stub = (await import('../support/fixtures.js')).electronStub(root);
	return { ...stub, dialog: { showMessageBox: M.box } };
});
vi.mock('../../src/base/index.js', async (load) => ({
	...(await load<typeof import('../../src/base/index.js')>()),
	UI_BUILD: `${root}/page`,
	LNX: true
}));
vi.mock('../../src/actions/download.js', () => ({ progress: () => {} }));
vi.mock('../../src/actions/processes.js', () => ({
	closeApp: () => Promise.resolve(false),
	closeGently: M.closeGently
}));

const { uninstall, wipesFolder } = await import('../../src/actions/uninstall.js');
const { loadCatalog } = await import('../../src/core/catalog.js');
const { D, saved } = await import('../../src/core/settings.js');
import type { HereApp } from '../../src/base/index.js';

const appImage = path.join(home, 'Applications', 'aGoldenTimer.AppImage');
/** the timer's settings folder: its catalog entry keeps them in ~/.local/share (home: 'share') */
const dataDir = path.join(root, 'share', 'aGoldenTimer');
const autostartEntry = path.join(root, 'config', 'autostart', 'aGoldenTimer.desktop');
const put = (file: string, text = 'x'): void => {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, text);
};
const answer = (response: number, checkboxChecked = false): void => {
	M.box.mockResolvedValue({ response, checkboxChecked });
};
/** the options of the one question asked */
const asked = (): MessageBoxOptions => {
	expect(M.box).toHaveBeenCalledOnce();
	return M.box.mock.calls[0]?.[0] ?? { message: '' };
};

beforeAll(async () => {
	await loadCatalog();
});
beforeEach(() => {
	vi.clearAllMocks();
	M.closeGently.mockResolvedValue(false);
	for (const d of ['home', 'share', 'config'])
		fs.rmSync(path.join(root, d), { recursive: true, force: true });
	put(appImage);
	D.paths = { timer: appImage };
	D.installedVer = { timer: { version: '1.2.0', path: appImage } };
	D.notified = { timer: '1.3.0' };
});
afterAll(async () => {
	await saved();
	fs.rmSync(root, { recursive: true, force: true });
});

const timer = {
	key: 'timer',
	name: 'aGoldenTimer',
	win: { exe: 'aGoldenTimer.exe', folder: 'aGoldenTimer' }
} as unknown as HereApp; // only the names wipesFolder reads

describe('wipesFolder', () => {
	test("the app's own folder and file: its other files go with it", () => {
		expect(wipesFolder(timer, '/home/me/aGolden/aGoldenTimer/aGoldenTimer.exe')).toBe(true);
		expect(wipesFolder(timer, '/x/AGOLDENTIMER/agoldentimer.EXE')).toBe(true);
	});
	test('a copy in Downloads (another folder) keeps its folder', () => {
		expect(wipesFolder(timer, '/home/me/Downloads/aGoldenTimer.exe')).toBe(false);
	});
	test('a file located by hand under another name never takes the folder with it', () => {
		expect(wipesFolder(timer, '/x/aGoldenTimer/SomethingElse.exe')).toBe(false);
	});
});

describe('uninstall (Linux)', () => {
	test('aGoldenHub itself, or a key not in the catalog, is refused before anything is asked', async () => {
		for (const key of ['hub', 'nope', '__proto__', 'winonly'])
			await expect(uninstall(key)).rejects.toThrow("That can't be uninstalled from here.");
		expect(M.box).not.toHaveBeenCalled();
	});
	test('an app that is not found says so', async () => {
		fs.rmSync(appImage);
		D.paths = {};
		await expect(uninstall('timer')).rejects.toThrow(
			"aGoldenTimer isn't installed on this computer."
		);
		expect(M.box).not.toHaveBeenCalled();
	});
	test('Cancel in the dialog changes nothing', async () => {
		answer(1, true);
		expect(await uninstall('timer')).toEqual({ cancelled: true });
		expect(fs.existsSync(appImage)).toBe(true);
		expect(D.paths['timer']).toBe(appImage);
		expect(M.closeGently).not.toHaveBeenCalled();
	});
	test('the question names the file, with Cancel preselected', async () => {
		answer(1);
		await uninstall('timer');
		const o = asked();
		expect(o.message).toBe('Uninstall aGoldenTimer from this computer?');
		expect(o.detail).toContain(appImage);
		expect(o).toMatchObject({ defaultId: 1, cancelId: 1, buttons: ['Uninstall', 'Cancel'] });
	});
	test('"Also delete its settings" is offered only when it has some', async () => {
		answer(1);
		await uninstall('timer');
		expect(asked()).not.toHaveProperty('checkboxLabel');
		M.box.mockClear();
		fs.mkdirSync(dataDir, { recursive: true });
		await uninstall('timer');
		expect(asked().checkboxLabel).toBe('Also delete its settings and saved data');
	});
	test('Uninstall closes it, deletes the AppImage and its autostart entry, forgets it, and keeps its settings', async () => {
		put(path.join(dataDir, 'settings.json'));
		put(autostartEntry, `[Desktop Entry]\nExec="${appImage}" --hidden\n`);
		answer(0, false);
		expect(await uninstall('timer')).toEqual({
			note: 'aGoldenTimer is uninstalled. Its settings are kept in case you install it again.'
		});
		expect(M.closeGently).toHaveBeenCalledWith('aGoldenTimer.AppImage');
		expect(fs.existsSync(appImage)).toBe(false);
		expect(fs.existsSync(autostartEntry)).toBe(false);
		expect(fs.existsSync(path.join(dataDir, 'settings.json'))).toBe(true);
		expect(D.paths).not.toHaveProperty('timer');
		expect(D.installedVer).not.toHaveProperty('timer');
		expect(D.notified).not.toHaveProperty('timer');
	});
	test('with the box ticked its settings folder goes too', async () => {
		put(path.join(dataDir, 'settings.json'));
		answer(0, true);
		expect(await uninstall('timer')).toEqual({
			note: 'aGoldenTimer is uninstalled, with its settings and data.'
		});
		expect(fs.existsSync(dataDir)).toBe(false);
	});
	test('an AppImage that went away while the dialog was open still counts as uninstalled', async () => {
		M.box.mockImplementation(() => {
			fs.rmSync(appImage);
			return Promise.resolve({ response: 0, checkboxChecked: false });
		});
		await expect(uninstall('timer')).resolves.toHaveProperty('note');
		expect(D.paths).not.toHaveProperty('timer');
	});
	test.skipIf(process.platform === 'win32' || process.getuid?.() === 0)(
		'an AppImage that cannot be deleted is an error, and it stays remembered',
		async () => {
			const dir = path.dirname(appImage);
			fs.chmodSync(dir, 0o500);
			answer(0);
			try {
				await expect(uninstall('timer')).rejects.toThrow(`Couldn't delete ${appImage} (EACCES).`);
			} finally {
				fs.chmodSync(dir, 0o700);
			}
			expect(D.paths['timer']).toBe(appImage);
		}
	);
});
