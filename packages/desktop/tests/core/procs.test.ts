import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { afterAll, describe, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	return { root: tempDir() };
});
vi.mock('electron', async () => (await import('../support/fixtures.js')).electronStub(root));
vi.mock('../../src/base/index.js', async (load) => ({
	...(await load<typeof import('../../src/base/index.js')>()),
	LNX: true
}));

const { D, saved } = await import('../../src/core/settings.js');
const { fileSig } = await import('../../src/core/locations.js');
const P = await import('../../src/core/procs.js');

afterAll(async () => {
	await saved();
	fs.rmSync(root, { recursive: true, force: true });
});

test('exeBase: lower case, without .exe or .AppImage', () => {
	expect(P.exeBase('aGoldenTimer.exe')).toBe('agoldentimer');
	expect(P.exeBase('Timer.AppImage')).toBe('timer');
	expect(P.exeBase('plain')).toBe('plain');
	expect(P.exeBase(null)).toBe('');
});

describe('fileVersions', () => {
	const f = path.join(root, 'App.AppImage');
	test('a version read before counts while the file is unchanged, and stops counting when it changes', async () => {
		fs.writeFileSync(f, 'v1');
		D.verCache = { [f]: { sig: await fileSig(f), v: '2.0.0' } };
		expect(await P.fileVersions([f])).toEqual({ [f]: '2.0.0' });
		fs.writeFileSync(f, 'changed file');
		expect(await P.fileVersions([f])).toEqual({});
	});
	test('nothing new read: hub.json is not written', async () => {
		const hubJson = path.join(root, 'userData', 'hub.json');
		await saved();
		fs.rmSync(hubJson, { force: true });
		fs.writeFileSync(f, 'no version here');
		expect(await P.fileVersions([f])).toEqual({});
		await saved();
		expect(fs.existsSync(hubJson)).toBe(false);
	});
	test('files that are not there are left out', async () => {
		expect(await P.fileVersions([path.join(root, 'missing.AppImage')])).toEqual({});
	});
});

test.runIf(process.platform === 'linux')(
	'isRunning sees a program that was just started',
	async () => {
		const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 10000)'], {
			stdio: 'ignore'
		});
		try {
			await new Promise((r) => child.once('spawn', r));
			expect(await P.isRunning(path.basename(fs.realpathSync(process.execPath)))).toBe(true);
			expect(await P.isRunning('surely-no-such-program-runs')).toBe(false);
		} finally {
			child.kill();
		}
	}
);
