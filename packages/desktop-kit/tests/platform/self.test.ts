// This app's own file: the AppImage / portable .exe variables count only when they are really this app's, never ones
// inherited from the app that started it; clean() keeps them from reaching what this app starts.
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	return { root: tempDir() };
});
vi.mock('electron', async () => (await import('../support/fixtures.js')).electronStub(root));

const KEYS = [
	'PORTABLE_EXECUTABLE_FILE',
	'PORTABLE_EXECUTABLE_DIR',
	'PORTABLE_EXECUTABLE_APP_FILENAME',
	'APPIMAGE',
	'APPDIR',
	'ARGV0',
	'OWD'
];
const before = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
const realPlatform = process.platform;
const setPlatform = (p: NodeJS.Platform): void => {
	Object.defineProperty(process, 'platform', { value: p, configurable: true });
};
const ownFile = path.join(root, 'aGoldenHub.AppImage');
/** self.ts loaded with these variables in the environment (it reads them once, when it loads) */
async function withEnv(env: Record<string, string>) {
	for (const k of KEYS) Reflect.deleteProperty(process.env, k);
	Object.assign(process.env, env);
	vi.resetModules();
	return import('../../src/platform/self.js');
}

beforeEach(() => {
	fs.writeFileSync(ownFile, '');
	// the package.json beside the app (app.getAppPath()) names it
	fs.writeFileSync(
		path.join(root, 'package.json'),
		JSON.stringify({ name: 'agoldenhub-x', productName: 'aGoldenHub' })
	);
});
afterEach(() => {
	setPlatform(realPlatform);
	for (const k of KEYS) Reflect.deleteProperty(process.env, k);
	for (const [k, v] of Object.entries(before)) if (v !== undefined) process.env[k] = v;
});
afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});

describe('appimage (Linux)', () => {
	// this program runs from inside the AppImage's mounted folder (APPDIR)
	const appdir = path.dirname(process.execPath);
	test('the AppImage this program runs from', async () => {
		setPlatform('linux');
		const self = await withEnv({ APPIMAGE: ownFile, APPDIR: appdir });
		expect(await self.appimage()).toBe(ownFile);
		expect(await self.file()).toBe(ownFile);
	});
	test("another AppImage's variables (it started this app) are not this app's", async () => {
		setPlatform('linux');
		const self = await withEnv({ APPIMAGE: ownFile, APPDIR: path.join(root, 'other-mount') });
		expect(await self.appimage()).toBe('');
	});
	test('an APPDIR that only starts with the same letters is not the same folder', async () => {
		setPlatform('linux');
		const self = await withEnv({ APPIMAGE: ownFile, APPDIR: appdir.slice(0, -1) });
		expect(await self.appimage()).toBe('');
	});
	test('a file that is not there, or no variables at all, is no AppImage', async () => {
		setPlatform('linux');
		expect(
			await (await withEnv({ APPIMAGE: path.join(root, 'gone'), APPDIR: appdir })).appimage()
		).toBe('');
		expect(await (await withEnv({})).appimage()).toBe('');
	});
	test('not on Linux: never an AppImage', async () => {
		setPlatform('win32');
		const self = await withEnv({ APPIMAGE: ownFile, APPDIR: appdir });
		expect(await self.appimage()).toBe('');
	});
});

describe('portable (Windows)', () => {
	const exe = path.join(root, 'aGoldenHub.exe');
	beforeEach(() => {
		fs.writeFileSync(exe, '');
		setPlatform('win32');
	});
	test("the portable .exe whose program has this app's name", async () => {
		const self = await withEnv({
			PORTABLE_EXECUTABLE_FILE: exe,
			PORTABLE_EXECUTABLE_APP_FILENAME: 'aGoldenHub'
		});
		expect(await self.portable()).toBe(exe);
		expect(await self.file()).toBe(exe);
	});
	test("another app's portable variables (it started this app) are not this app's", async () => {
		const self = await withEnv({
			PORTABLE_EXECUTABLE_FILE: path.join(root, 'aGoldenTimer.exe'),
			PORTABLE_EXECUTABLE_APP_FILENAME: 'aGoldenTimer'
		});
		expect(await self.portable()).toBe('');
	});
	test('without a readable package.json only the program’s own name counts', async () => {
		fs.rmSync(path.join(root, 'package.json'));
		const self = await withEnv({
			PORTABLE_EXECUTABLE_FILE: exe,
			PORTABLE_EXECUTABLE_APP_FILENAME: 'aGoldenHub'
		});
		expect(await self.portable()).toBe('');
	});
	test('a named file that is not there is refused', async () => {
		const self = await withEnv({
			PORTABLE_EXECUTABLE_FILE: path.join(root, 'missing.exe'),
			PORTABLE_EXECUTABLE_APP_FILENAME: 'aGoldenHub'
		});
		expect(await self.portable()).toBe('');
	});
});

test('clean() removes every one of these variables, and the values read before still count', async () => {
	setPlatform('linux');
	const self = await withEnv({
		APPIMAGE: ownFile,
		APPDIR: path.dirname(process.execPath),
		ARGV0: 'x',
		OWD: '/',
		PORTABLE_EXECUTABLE_DIR: 'C:\\'
	});
	self.clean();
	for (const k of KEYS) expect(process.env[k], k).toBeUndefined();
	expect(await self.appimage()).toBe(ownFile);
});

describe('ownFile', () => {
	test('Linux: the AppImage', async () => {
		setPlatform('linux');
		const self = await withEnv({ APPIMAGE: ownFile, APPDIR: path.dirname(process.execPath) });
		expect(await self.ownFile()).toBe(ownFile);
	});
	test("Windows, run from source (not built, no portable .exe): ''", async () => {
		setPlatform('win32');
		const self = await withEnv({});
		expect(await self.ownFile()).toBe('');
	});
});
