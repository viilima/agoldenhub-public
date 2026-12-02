// Closing apps: taskkill on Windows (by its full path), signals on Linux; "gently" asks first and forces only after.
import { beforeEach, describe, expect, test, vi } from 'vitest';

const M = vi.hoisted(() => ({
	run: vi.fn<(file: string, args: string[]) => Promise<{ ok: boolean; out: string }>>(),
	end: vi.fn<(file: string, force?: boolean) => Promise<boolean>>(),
	isRunning: vi.fn<(exe: string) => Promise<boolean>>()
}));
vi.mock('../../src/core/index.js', () => ({ isRunning: M.isRunning }));
vi.mock('../../src/platform/index.js', () => ({ linux: { end: M.end } }));

/** processes.ts as it is on Linux (true) or Windows (false) */
async function on(lnx: boolean) {
	vi.resetModules();
	vi.doMock('../../src/base/index.js', async (load) => ({
		...(await load<typeof import('../../src/base/index.js')>()),
		LNX: lnx,
		run: M.run,
		sleep: () => Promise.resolve()
	}));
	return import('../../src/actions/processes.js');
}
/** the arguments taskkill was run with, after checking it was System32's own */
const taskkillArgs = (): string[][] =>
	M.run.mock.calls.map(([file, args]) => {
		expect(file).toMatch(/System32[\\/]taskkill\.exe$/);
		return args;
	});

beforeEach(() => {
	vi.clearAllMocks();
	M.run.mockResolvedValue({ ok: true, out: '' });
	M.end.mockResolvedValue(true);
	M.isRunning.mockResolvedValue(false);
});

describe('Windows', () => {
	test('closeApp force-closes every copy and what it started; its answer is whether one was closed', async () => {
		const P = await on(false);
		expect(await P.closeApp('aGoldenTimer.exe')).toBe(true);
		M.run.mockResolvedValueOnce({ ok: false, out: '' });
		expect(await P.closeApp('aGoldenTimer.exe')).toBe(false);
		expect(taskkillArgs()[0]).toEqual(['/F', '/T', '/IM', 'aGoldenTimer.exe']);
	});
	test('askClose asks the normal way (no /F)', async () => {
		const P = await on(false);
		expect(await P.askClose('aGoldenTimer.exe')).toBe(true);
		expect(taskkillArgs()).toEqual([['/T', '/IM', 'aGoldenTimer.exe']]);
	});
	test('closeGently forces only an app that is still open after it was asked', async () => {
		const P = await on(false);
		await P.closeGently('A.exe');
		expect(taskkillArgs()).toEqual([['/T', '/IM', 'A.exe']]);
		M.run.mockClear();
		M.isRunning.mockResolvedValue(true);
		await P.closeGently('A.exe');
		expect(taskkillArgs()).toEqual([
			['/T', '/IM', 'A.exe'],
			['/F', '/T', '/IM', 'A.exe']
		]);
	});
});

describe('Linux', () => {
	test('closeApp ends it by force; askClose asks it to end', async () => {
		const P = await on(true);
		expect(await P.closeApp('Timer.AppImage')).toBe(true);
		expect(M.end).toHaveBeenLastCalledWith('Timer.AppImage', true);
		expect(await P.askClose('Timer.AppImage')).toBe(false);
		expect(M.end).toHaveBeenLastCalledWith('Timer.AppImage', false);
		expect(M.run).not.toHaveBeenCalled();
	});
	test('closeGently: an app that was not running is not forced, and counts as not running', async () => {
		const P = await on(true);
		expect(await P.closeGently('Timer.AppImage')).toBe(false);
		expect(M.end).toHaveBeenCalledTimes(1);
		expect(M.end).toHaveBeenCalledWith('Timer.AppImage', false);
	});
	test('closeGently: one that closes when asked is never forced', async () => {
		const P = await on(true);
		M.isRunning.mockResolvedValueOnce(true).mockResolvedValueOnce(true).mockResolvedValue(false);
		expect(await P.closeGently('Timer.AppImage')).toBe(true);
		expect(M.end).not.toHaveBeenCalledWith('Timer.AppImage', true);
	});
	test('closeGently: one still open after six seconds is forced', async () => {
		const P = await on(true);
		M.isRunning.mockResolvedValue(true);
		expect(await P.closeGently('Timer.AppImage')).toBe(true);
		expect(M.end).toHaveBeenLastCalledWith('Timer.AppImage', true);
	});
});
