import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	return { root: tempDir() };
});
const M = vi.hoisted(() => ({
	LNX: false,
	place: vi.fn(() => Promise.resolve()),
	restartInto: vi.fn(() => Promise.resolve()),
	spawnDetached: vi.fn(() => true),
	/** the options fetchChecked gave the last download */
	opts: null as null | {
		expect?: { sha?: string; size?: number };
		allowHost?: (h: string) => boolean;
	},
	download: vi.fn()
}));
vi.mock('../../src/core/index.js', async () => {
	const real = await vi.importActual<typeof import('../../src/core/download.js')>(
		'../../src/core/download.js'
	);
	// the real download checks the SHA-256 on the way in: this one writes "release" and checks it the same way
	M.download.mockImplementation(
		(_url: string, dest: string, o: NonNullable<typeof M.opts>): Promise<void> => {
			M.opts = o;
			const sha = crypto.createHash('sha256').update('release').digest('hex');
			if (o.expect?.sha && o.expect.sha.toLowerCase() !== sha)
				return Promise.reject(new real.ChecksumError('mismatch'));
			fs.writeFileSync(dest, 'release');
			return Promise.resolve();
		}
	);
	return {
		download: M.download,
		ChecksumError: real.ChecksumError,
		isGitHubHost: real.isGitHubHost
	};
});
vi.mock('electron', async () => (await import('../support/fixtures.js')).electronStub(root));
vi.mock('../../src/base/index.js', async (load) => ({
	...(await load<typeof import('../../src/base/index.js')>()),
	spawnDetached: M.spawnDetached,
	get LNX() {
		return M.LNX;
	}
}));
vi.mock('../../src/platform/index.js', () => ({
	linux: { place: M.place, restartInto: M.restartInto }
}));

const { ChecksumError, fetchChecked, replaceSelf, updateScript } =
	await import('../../src/actions/self-update.js');

afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});
beforeEach(() => {
	vi.clearAllMocks();
});

/** a downloaded file in its own folder, and whether it was dropped */
const fetched = (dirName = 'dl') => {
	const tmpDir = path.join(root, dirName);
	fs.mkdirSync(tmpDir, { recursive: true });
	const tmp = path.join(tmpDir, 'new.bin');
	fs.writeFileSync(tmp, 'new');
	const drop = vi.fn(() => Promise.resolve());
	return { tmp, tmpDir, drop };
};
const options = (self: string) => ({
	self,
	name: 'aGoldenX',
	version: '1.2',
	tag: 'x',
	log: vi.fn(),
	logFile: path.join(root, 'log.txt')
});

describe('replaceSelf on Linux', () => {
	test('swaps the AppImage in, drops the download, restarts it', async () => {
		M.LNX = true;
		const f = fetched();
		await replaceSelf(f, options('/apps/aGoldenX.AppImage'));
		expect(M.place).toHaveBeenCalledWith(f.tmp, '/apps/aGoldenX.AppImage');
		expect(f.drop).toHaveBeenCalled();
		expect(M.restartInto).toHaveBeenCalledWith('/apps/aGoldenX.AppImage');
	});
	test('a failed swap still drops the download, and restarts nothing', async () => {
		M.LNX = true;
		M.place.mockRejectedValueOnce(new Error('EACCES'));
		const f = fetched();
		await expect(replaceSelf(f, options('/apps/aGoldenX.AppImage'))).rejects.toThrow('EACCES');
		expect(f.drop).toHaveBeenCalled();
		expect(M.restartInto).not.toHaveBeenCalled();
	});
});

describe('replaceSelf on Windows', () => {
	test('writes the script beside the download and starts it hidden', async () => {
		M.LNX = false;
		const f = fetched();
		const o = options('C:\\apps\\aGoldenX.exe');
		await replaceSelf(f, o);
		const script = path.join(f.tmpDir, 'aGoldenX-update.cmd');
		expect(fs.readFileSync(script, 'utf8')).toContain('copy /y');
		expect(M.spawnDetached).toHaveBeenCalledWith(
			expect.any(String),
			['/c', script],
			{ windowsHide: true },
			expect.any(Function)
		);
		expect(o.log).toHaveBeenCalledWith('x: restarting into 1.2 (C:\\apps\\aGoldenX.exe)');
		expect(f.drop).not.toHaveBeenCalled(); // the script removes its folder once it has run
	});
	test('a path with % in it is refused before anything is written', async () => {
		M.LNX = false;
		const f = fetched('dl2');
		await expect(replaceSelf(f, options('C:\\100%\\aGoldenX.exe'))).rejects.toThrow(/% or a "/);
		expect(f.drop).toHaveBeenCalled();
		expect(M.spawnDetached).not.toHaveBeenCalled();
	});
	test('a script that cannot start is reported, the download dropped', async () => {
		M.LNX = false;
		M.spawnDetached.mockReturnValueOnce(false);
		const f = fetched('dl3');
		await expect(replaceSelf(f, options('C:\\apps\\aGoldenX.exe'))).rejects.toThrow(
			"aGoldenX couldn't start its update. Try again."
		);
		expect(f.drop).toHaveBeenCalled();
	});
});

describe('updateScript', () => {
	const f = { tmp: 'T\\new.exe', tmpDir: 'T', drop: () => Promise.resolve() };
	test('waits for the old copy, copies, starts the new one and removes its folder', () => {
		const lines = updateScript(f, 'C:\\a\\X.exe', 'C:\\log.txt', 'hub');
		expect(lines).toContain('copy /y "T\\new.exe" "C:\\a\\X.exe" >nul 2>&1 && goto run');
		expect(lines).toContain('start "" "C:\\a\\X.exe"');
		expect(lines.at(-1)).toBe('rmdir /s /q "T"');
		expect(lines.filter((l) => l.startsWith('>>"C:\\log.txt"'))).toHaveLength(2);
	});
	test('without a log file it writes no log lines', () => {
		expect(updateScript(f, 'X.exe', '', 'x').some((l) => l.startsWith('>>'))).toBe(false);
	});
});

describe('fetchChecked', () => {
	const RIGHT = crypto.createHash('sha256').update('release').digest('hex');
	test('downloads into a new folder of its own and keeps it when the SHA-256 matches', async () => {
		const f = await fetchChecked('https://x/f', RIGHT.toUpperCase(), {
			name: 'aGoldenX',
			fileName: 'aGoldenX.exe'
		});
		expect(path.basename(f.tmp)).toBe('aGoldenX.exe');
		expect(path.basename(f.tmpDir)).toMatch(/^aGoldenX-/);
		expect(fs.readFileSync(f.tmp, 'utf8')).toBe('release');
		await f.drop();
		expect(fs.existsSync(f.tmpDir)).toBe(false);
	});
	test('another SHA-256: refused, nothing left behind', async () => {
		const before = fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith('aGoldenY-')).length;
		await expect(
			fetchChecked('https://x/f', 'ab'.repeat(32), { name: 'aGoldenY', fileName: 'y.exe' })
		).rejects.toBeInstanceOf(ChecksumError);
		expect(fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith('aGoldenY-'))).toHaveLength(
			before
		);
	});
	test('no SHA-256 listed, or one that is not 64 hex digits: not even downloaded', async () => {
		M.download.mockClear();
		for (const sha of ['', 'abc', 'zz'.repeat(32)])
			await expect(
				fetchChecked('https://x/f', sha, { name: 'aGoldenZ', fileName: 'z' })
			).rejects.toBeInstanceOf(ChecksumError);
		expect(M.download).not.toHaveBeenCalled();
	});
	test('asks the download for the size and GitHub hosts only', async () => {
		const f = await fetchChecked('https://x/f', RIGHT, {
			name: 'aGoldenW',
			fileName: 'w',
			size: 7
		});
		await f.drop();
		expect(M.opts?.expect).toEqual({ sha: RIGHT, size: 7 });
		expect(M.opts?.allowHost?.('objects.githubusercontent.com')).toBe(true);
		expect(M.opts?.allowHost?.('evil.example')).toBe(false);
	});
});
