import { beforeEach, describe, expect, test, vi } from 'vitest';

const M = vi.hoisted(() => ({
	LNX: false,
	setLoginItemSettings: vi.fn(),
	getLoginItemSettings: vi.fn(() => ({ openAtLogin: true })),
	autostart: vi.fn(() => Promise.resolve()),
	autostartFile: vi.fn((file: string) => `${file}.desktop`),
	exists: vi.fn(() => Promise.resolve(true))
}));
vi.mock('electron', () => ({
	app: {
		setLoginItemSettings: M.setLoginItemSettings,
		getLoginItemSettings: M.getLoginItemSettings
	}
}));
vi.mock('../../src/base/index.js', async (load) => ({
	...(await load<typeof import('../../src/base/index.js')>()),
	exists: M.exists,
	get LNX() {
		return M.LNX;
	}
}));
vi.mock('../../src/platform/linux.js', () => ({
	autostart: M.autostart,
	autostartFile: M.autostartFile
}));

const { startAtSignIn, startsAtSignIn } = await import('../../src/platform/startup.js');

beforeEach(() => {
	vi.clearAllMocks();
});

describe('startAtSignIn', () => {
	test('Windows: the login item for this file, started with --hidden', async () => {
		M.LNX = false;
		await startAtSignIn('aGoldenX', 'C:\\x\\aGoldenX.exe', true);
		expect(M.setLoginItemSettings).toHaveBeenCalledWith({
			openAtLogin: true,
			path: 'C:\\x\\aGoldenX.exe',
			args: ['--hidden']
		});
	});
	test('Windows without its own file: the running program', async () => {
		M.LNX = false;
		await startAtSignIn('aGoldenX', '', false);
		expect(M.setLoginItemSettings).toHaveBeenCalledWith({
			openAtLogin: false,
			path: process.execPath,
			args: ['--hidden']
		});
	});
	test('Windows: a refusal is swallowed', async () => {
		M.LNX = false;
		M.setLoginItemSettings.mockImplementationOnce(() => {
			throw new Error('no');
		});
		await expect(startAtSignIn('aGoldenX', 'a.exe', true)).resolves.toBeUndefined();
	});
	test('Linux: the autostart entry, with --hidden', async () => {
		M.LNX = true;
		await startAtSignIn('aGoldenX', '/a/aGoldenX.AppImage', true);
		expect(M.autostart).toHaveBeenCalledWith('aGoldenX', '/a/aGoldenX.AppImage', true, [
			'--hidden'
		]);
		expect(M.setLoginItemSettings).not.toHaveBeenCalled();
	});
});

describe('startsAtSignIn', () => {
	test('Windows: what Windows says for this file with --hidden', async () => {
		M.LNX = false;
		expect(await startsAtSignIn('C:\\x\\a.exe')).toBe(true);
		expect(M.getLoginItemSettings).toHaveBeenCalledWith({
			path: 'C:\\x\\a.exe',
			args: ['--hidden']
		});
	});
	test('Linux: whether its autostart entry is there', async () => {
		M.LNX = true;
		M.exists.mockResolvedValueOnce(false);
		expect(await startsAtSignIn('/a/x.AppImage')).toBe(false);
		expect(M.exists).toHaveBeenCalledWith('/a/x.AppImage.desktop');
	});
	test('without its own file: never', async () => {
		expect(await startsAtSignIn('')).toBe(false);
		expect(M.getLoginItemSettings).not.toHaveBeenCalled();
	});
});
