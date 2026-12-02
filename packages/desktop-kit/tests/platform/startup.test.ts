import { beforeEach, describe, expect, test, vi } from 'vitest';

const M = vi.hoisted(() => ({
	LNX: false,
	setLoginItemSettings: vi.fn(),
	autostart: vi.fn(() => Promise.resolve())
}));
vi.mock('electron', () => ({ app: { setLoginItemSettings: M.setLoginItemSettings } }));
vi.mock('../../src/base/index.js', async (load) => ({
	...(await load<typeof import('../../src/base/index.js')>()),
	get LNX() {
		return M.LNX;
	}
}));
vi.mock('../../src/platform/linux.js', () => ({ autostart: M.autostart }));

const { startAtSignIn } = await import('../../src/platform/startup.js');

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
