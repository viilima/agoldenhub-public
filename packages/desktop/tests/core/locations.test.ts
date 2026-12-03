import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import type { HereApp } from '../../src/base/index.js';

const { root, home } = await vi.hoisted(async () => {
	const { tempDir, writeCatalog } = await import('../support/fixtures.js');
	const root = tempDir();
	writeCatalog(`${root}/page`);
	// the home folder (default install folder, ~/Applications) and %LOCALAPPDATA% are temporary folders too
	process.env.HOME = `${root}/home`;
	process.env.LOCALAPPDATA = `${root}/local`;
	return { root, home: `${root}/home` };
});
vi.mock('electron', async () => (await import('../support/fixtures.js')).electronStub(root));
vi.mock('../../src/base/index.js', async (load) => ({
	...(await load<typeof import('../../src/base/index.js')>()),
	UI_BUILD: `${root}/page`,
	LNX: true
}));

const { state } = await import('../../src/base/index.js');
const { findApp, isHere, loadCatalog } = await import('../../src/core/catalog.js');
const { D } = await import('../../src/core/settings.js');
const L = await import('../../src/core/locations.js');

let timer: HereApp;
beforeAll(async () => {
	await loadCatalog();
	const a = findApp('timer');
	if (!isHere(a)) throw new Error('the test catalog has no timer for Linux');
	timer = a;
});
beforeEach(() => {
	D.paths = {};
	D.installDir = '';
	state.rootOk = null;
	L.invalidateScan(true);
	fs.rmSync(home, { recursive: true, force: true });
	fs.rmSync(path.join(root, 'downloads'), { recursive: true, force: true });
	fs.mkdirSync(home, { recursive: true });
});
afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});
const put = (file: string, text = 'x'): string => {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, text);
	return file;
};
/** the first bytes of a real AppImage (type 2): what a file found by searching must start with */
const APPIMAGE = '\x7fELF\x02\x01\x01\x00AI\x02 rest of it';

describe('fileSig', () => {
	test('is size:modified time, and changes when the file does', async () => {
		const f = put(path.join(root, 'sig.bin'), 'abcd');
		fs.utimesSync(f, 1000, 1700000000.4);
		expect(await L.fileSig(f)).toBe('4:1700000000400');
		fs.writeFileSync(f, 'abcdef');
		expect(await L.fileSig(f)).toMatch(/^6:/);
	});
	test("is '' for a file that isn't there", async () => {
		expect(await L.fileSig(path.join(root, 'nope'))).toBe('');
	});
});

describe('installRoot', () => {
	test('the folder picked in Settings wins', async () => {
		D.installDir = '/picked';
		expect(await L.installRoot()).toBe('/picked');
	});
	test('else ~/aGolden, looked at again until it exists, and made when asked to', async () => {
		const c = path.join(home, 'aGolden');
		expect(await L.installRoot()).toBe(c);
		expect(state.rootOk).toBeNull();
		expect(fs.existsSync(c)).toBe(false);
		expect(await L.installRoot(true)).toBe(c);
		expect(fs.statSync(c).isDirectory()).toBe(true);
		expect(state.rootOk).toBe(true);
	});
	test.skipIf(process.platform === 'win32' || process.getuid?.() === 0)(
		'a ~/aGolden that cannot be written sends new apps to the old place',
		async () => {
			const c = path.join(home, 'aGolden');
			fs.mkdirSync(c);
			fs.chmodSync(c, 0o500);
			try {
				expect(await L.installRoot()).toBe(path.join(root, 'local', 'Programs'));
				expect(state.rootOk).toBe(false);
			} finally {
				fs.chmodSync(c, 0o700);
			}
		}
	);
});

describe('finding an app', () => {
	test('Linux: an app goes to ~/Applications', async () => {
		expect(await L.defaultPath(timer)).toBe(
			path.join(home, 'Applications', 'aGoldenTimer.AppImage')
		);
	});
	test('where it was put before comes first, then its usual place', async () => {
		const usual = put(path.join(home, 'Applications', 'aGoldenTimer.AppImage'));
		const chosen = put(path.join(root, 'elsewhere', 'Timer.AppImage'));
		D.paths['timer'] = chosen;
		expect(await L.findExe(timer)).toBe(chosen);
		expect(await L.exeOf(timer)).toBe('Timer.AppImage');
		fs.rmSync(chosen); // moved away: the usual place is used
		expect(await L.findExe(timer)).toBe(usual);
	});
	test("not found anywhere: '' (and exeOf falls back to the catalog's name)", async () => {
		expect(await L.findExe(timer)).toBe('');
		expect(await L.exeOf(timer)).toBe('aGoldenTimer.AppImage');
	});
	test('findExeAnywhere also looks one folder deep in Downloads, ignoring the case of the name', async () => {
		const there = put(path.join(root, 'downloads', 'apps', 'AGOLDENTIMER.APPIMAGE'), APPIMAGE);
		expect(await L.findExe(timer)).toBe(''); // no search yet
		expect(await L.findExeAnywhere(timer)).toBe(there);
		expect(await L.findExe(timer)).toBe(there); // the last search counts from here on
	});
	test('a file of that name that is not a program is never taken for the app', async () => {
		L.invalidateScan(true);
		put(path.join(root, 'downloads', 'aGoldenTimer.AppImage'), 'PK\x03\x04 a zip, renamed');
		expect(await L.findExeAnywhere(timer)).toBe('');
	});
	test('looksLikeApp: an .exe starts with MZ, an AppImage is ELF with its AI mark', async () => {
		expect(await L.looksLikeApp(put(path.join(root, 'k', 'a.exe'), 'MZ\x90'))).toBe(true);
		expect(await L.looksLikeApp(put(path.join(root, 'k', 'b.exe'), 'ZM'))).toBe(false);
		expect(await L.looksLikeApp(put(path.join(root, 'k', 'c.AppImage'), APPIMAGE))).toBe(true);
		expect(await L.looksLikeApp(put(path.join(root, 'k', 'd.AppImage'), '\x7fELF plain'))).toBe(
			false
		);
		expect(await L.looksLikeApp(path.join(root, 'k', 'none.exe'))).toBe(false);
	});
	test('the search is reused for 5 minutes, but a file that went is never given', async () => {
		const there = put(path.join(root, 'downloads', 'aGoldenTimer.AppImage'), APPIMAGE);
		expect(await L.findExeAnywhere(timer)).toBe(there);
		fs.rmSync(there);
		expect(await L.findExeAnywhere(timer)).toBe('');
	});
});
