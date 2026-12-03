import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';

const { root, home } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	const root = tempDir();
	// ~/Applications, where a Linux app goes, is read from HOME when linux.ts loads
	process.env.HOME = `${root}/home`;
	return { root, home: `${root}/home` };
});
const M = vi.hoisted(() => ({
	findApp: vi.fn(),
	findExe: vi.fn<() => Promise<string>>(),
	download:
		vi.fn<
			(
				key: string,
				url: string,
				dest: string,
				expect: { sha: string; size?: number }
			) => Promise<void>
		>(),
	closeApp: vi.fn<(exe: string) => Promise<boolean>>(),
	askClose: vi.fn<(exe: string) => Promise<boolean>>(),
	isRunning: vi.fn<(exe: string) => Promise<boolean>>(),
	confirm: vi.fn<() => Promise<{ response: number }>>(),
	launch: vi.fn<(file: string) => Promise<void>>(),
	shortcut: vi.fn<() => Promise<void>>()
}));
vi.mock('electron', async () => (await import('../support/fixtures.js')).electronStub(root));
vi.mock('../../src/base/index.js', async (load) => ({
	...(await load<typeof import('../../src/base/index.js')>()),
	LNX: true,
	sleep: () => Promise.resolve()
}));
vi.mock('../../src/core/index.js', async (load) => ({
	...(await load<typeof import('../../src/core/index.js')>()),
	findApp: M.findApp,
	findExe: M.findExe,
	isRunning: M.isRunning,
	confirmBox: M.confirm,
	ulog: () => {}
}));
vi.mock('../../src/platform/index.js', async (load) => {
	const real = await load<typeof import('../../src/platform/index.js')>();
	return { ...real, linux: { ...real.linux, launch: M.launch } };
});
vi.mock('../../src/actions/download.js', () => ({ download: M.download, progress: () => {} }));
vi.mock('../../src/actions/processes.js', () => ({
	closeApp: M.closeApp,
	askClose: M.askClose
}));
vi.mock('../../src/actions/system.js', () => ({ startMenuShortcut: M.shortcut }));

const { install } = await import('../../src/actions/install.js');
const { D, saved } = await import('../../src/core/settings.js');

/** what the release file holds, and the SHA-256 GitHub lists for it */
const BODY = Buffer.from('a new AppImage');
const SHA = crypto.createHash('sha256').update(BODY).digest('hex');
const app = (key: string) => ({
	key,
	name: key,
	on: [],
	win: { exe: `${key}.AppImage`, folder: key, data: key }
});
/** where a new Linux install of `key` goes */
const usual = (key: string): string => path.join(home, 'Applications', `${key}.AppImage`);
/** the download folders the stand-in download wrote into */
const downloadedTo = (): string[] => M.download.mock.calls.map((c) => path.dirname(c[2]));

beforeEach(() => {
	vi.clearAllMocks();
	M.findApp.mockImplementation((k: string) => app(k));
	M.findExe.mockResolvedValue('');
	M.closeApp.mockResolvedValue(false);
	M.askClose.mockResolvedValue(true);
	M.isRunning.mockResolvedValue(false);
	M.confirm.mockResolvedValue({ response: 1 });
	M.launch.mockResolvedValue();
	M.shortcut.mockResolvedValue();
	// the stand-in download writes the release file where it is asked to, and (as the real one does on the way in)
	// refuses it, leaving nothing, when it isn't the SHA-256 asked for
	M.download.mockImplementation(async (_k, _u, dest, want) => {
		if (want.sha !== SHA)
			throw new Error(
				"The download didn't match the SHA-256 GitHub lists for it, so it wasn't used. Try again."
			);
		await fs.promises.writeFile(dest, BODY);
	});
	D.latest = {};
	D.paths = {};
	D.installedVer = {};
	D.notified = {};
	fs.rmSync(home, { recursive: true, force: true });
});
afterAll(async () => {
	await saved();
	fs.rmSync(root, { recursive: true, force: true });
});

describe('install', () => {
	test('two asks for the same app at once share one install', async () => {
		let release: () => void = () => {};
		D.latest['timer'] = { url: 'https://x/timer', version: '1.0.0', sha: SHA };
		M.download.mockImplementation(
			() =>
				new Promise<void>((_r, no) => {
					release = () => {
						no(new Error('stopped'));
					};
				})
		);
		const a = install('timer', false);
		const b = install('timer', true);
		expect(b).toBe(a);
		await vi.waitFor(() => {
			expect(M.download).toHaveBeenCalledTimes(1);
		});
		release();
		await expect(a).rejects.toThrow('stopped');
		// once it has ended, the next ask starts a new one
		M.download.mockRejectedValueOnce(new Error('again'));
		await expect(install('timer', false)).rejects.toThrow('again');
	});
	test("aGoldenHub's own update is refused without a SHA-256 (it would run unchecked)", async () => {
		D.latest['hub'] = { url: 'https://x/hub', version: '2.0.0' };
		await expect(install('hub', false)).rejects.toThrow(/SHA-256/);
		expect(M.download).not.toHaveBeenCalled();
	});
	test('no app is installed without a SHA-256, or with one that is not 64 hex digits', async () => {
		for (const sha of [undefined, '', 'f', SHA.toUpperCase()]) {
			D.latest['timer'] = {
				url: 'https://x/timer',
				version: '1.0.0',
				...(sha === undefined ? {} : { sha })
			};
			await expect(install('timer', false)).rejects.toThrow(/SHA-256/);
		}
		expect(M.download).not.toHaveBeenCalled();
		expect(fs.existsSync(usual('timer'))).toBe(false);
	});
	test('the download is asked for the listed SHA-256 and size', async () => {
		D.latest['timer'] = { url: 'https://x/timer', version: '1.0.0', sha: SHA, size: BODY.length };
		await install('timer', false);
		expect(M.download.mock.calls[0]?.[3]).toEqual({ sha: SHA, size: BODY.length });
	});
	test('an app with no file for this system is refused before anything is downloaded', async () => {
		M.findApp.mockReturnValue(undefined);
		await expect(install('nope', false)).rejects.toThrow("There's no Linux version of that app.");
		M.findApp.mockReturnValue({ ...app('x'), win: null });
		await expect(install('x', false)).rejects.toThrow("There's no Linux version of that app.");
		expect(M.download).not.toHaveBeenCalled();
	});
	test('a release without a file for this system says so (nothing downloaded)', async () => {
		D.latest['timer'] = { version: '1.0.0', url: '', sha: SHA };
		await expect(install('timer', false)).rejects.toThrow(/Couldn't find the Linux file/);
		expect(M.download).not.toHaveBeenCalled();
	});
});

describe('a new install (Linux)', () => {
	test('the checked file goes to ~/Applications, runnable, and is remembered with its version', async () => {
		D.latest['timer'] = { url: 'https://x/timer', version: '1.2.0', sha: SHA };
		D.notified['timer'] = '1.2.0';
		const r = await install('timer', false);
		const target = usual('timer');
		expect(fs.readFileSync(target)).toEqual(BODY);
		if (process.platform !== 'win32') expect(fs.statSync(target).mode & 0o777).toBe(0o755);
		expect(D.paths['timer']).toBe(target);
		expect(D.installedVer['timer']).toEqual({
			version: '1.2.0',
			path: target,
			sig: expect.stringMatching(new RegExp(`^${BODY.length}:\\d+$`)) as unknown
		});
		expect(D.notified).not.toHaveProperty('timer');
		expect(r.note).toMatch(new RegExp(`^timer is installed in ${target}\\.`));
		expect(M.shortcut).toHaveBeenCalledWith(expect.objectContaining({ key: 'timer' }), target);
	});
	test('the download goes into a new private folder, which is removed afterwards', async () => {
		D.latest['timer'] = { url: 'https://x/timer', version: '1.2.0', sha: SHA };
		await install('timer', false);
		const [dir] = downloadedTo();
		expect(path.basename(dir ?? '')).toMatch(/^aGoldenHub-/);
		expect(fs.existsSync(dir ?? '')).toBe(false);
	});
	test('a download that does not match the SHA-256 is thrown away and nothing is replaced', async () => {
		fs.mkdirSync(path.dirname(usual('timer')), { recursive: true });
		fs.writeFileSync(usual('timer'), 'the old one');
		M.findExe.mockResolvedValue(usual('timer'));
		D.latest['timer'] = { url: 'https://x/timer', version: '1.2.0', sha: SHA.replace(/./, '0') };
		await expect(install('timer', false)).rejects.toThrow(/didn't match the SHA-256/);
		expect(fs.readFileSync(usual('timer'), 'utf8')).toBe('the old one');
		expect(fs.existsSync(downloadedTo()[0] ?? '')).toBe(false);
		expect(D.installedVer).toEqual({});
		expect(M.closeApp).not.toHaveBeenCalled(); // checked before the app is closed
	});
	test('a failed download leaves no temporary folder behind', async () => {
		D.latest['timer'] = { url: 'https://x/timer', version: '1.2.0', sha: SHA };
		M.download.mockImplementation(async (_k, _u, dest) => {
			await fs.promises.writeFile(dest, 'half');
			throw new Error('The download failed (503).');
		});
		await expect(install('timer', false)).rejects.toThrow('The download failed (503).');
		expect(fs.existsSync(downloadedTo()[0] ?? '')).toBe(false);
	});
});

describe('an update (Linux)', () => {
	const elsewhere = path.join(root, 'elsewhere', 'Timer.AppImage');
	beforeEach(() => {
		fs.mkdirSync(path.dirname(elsewhere), { recursive: true });
		fs.writeFileSync(elsewhere, 'old');
		M.findExe.mockResolvedValue(elsewhere);
		D.latest['timer'] = { url: 'https://x/timer', version: 'v1.3.0', sha: SHA };
	});
	test('replaces the copy where it was found, not the usual place', async () => {
		const r = await install('timer', false);
		expect(fs.readFileSync(elsewhere)).toEqual(BODY);
		expect(fs.existsSync(usual('timer'))).toBe(false);
		expect(D.paths['timer']).toBe(elsewhere);
		expect(r.note).toBe('timer is updated to 1.3.');
		expect(M.launch).not.toHaveBeenCalled();
	});
	test('an open app is asked to close the normal way, never force closed when it does, and reopened', async () => {
		M.isRunning.mockResolvedValueOnce(true).mockResolvedValue(false);
		const r = await install('timer', false);
		expect(M.askClose).toHaveBeenCalledWith('Timer.AppImage');
		expect(M.confirm).not.toHaveBeenCalled();
		expect(M.closeApp).not.toHaveBeenCalled();
		expect(M.launch).toHaveBeenCalledWith(elsewhere);
		expect(r.note).toBe('timer is updated to 1.3. It was open, so it was closed and reopened.');
	});
	test('one that stays open is force closed only when you say so', async () => {
		M.isRunning.mockResolvedValue(true);
		M.confirm.mockResolvedValue({ response: 0 });
		const r = await install('timer', false);
		expect(M.confirm).toHaveBeenCalledTimes(1);
		expect(M.closeApp).toHaveBeenCalledWith('Timer.AppImage');
		expect(fs.readFileSync(elsewhere)).toEqual(BODY);
		expect(r.note).toMatch(/closed and reopened/);
	});
	test('"Not now" leaves it open and unchanged, and drops the download', async () => {
		M.isRunning.mockResolvedValue(true);
		const r = await install('timer', false);
		expect(r).toEqual({ skipped: true, note: "timer is still open, so it wasn't updated" });
		expect(M.closeApp).not.toHaveBeenCalled();
		expect(fs.readFileSync(elsewhere, 'utf8')).toBe('old');
		expect(fs.existsSync(downloadedTo()[0] ?? '')).toBe(false);
		expect(D.installedVer).toEqual({});
	});
});

describe("aGoldenHub's own update (Linux)", () => {
	test('run from the source (no AppImage of its own): refused, and the download is removed', async () => {
		D.latest['hub'] = { url: 'https://x/hub', version: '2.0.0', sha: SHA };
		await expect(install('hub', false)).rejects.toThrow(
			'aGoldenHub can only update itself when it runs as its own AppImage (not from the source).'
		);
		expect(fs.existsSync(downloadedTo()[0] ?? '')).toBe(false);
	});
});
