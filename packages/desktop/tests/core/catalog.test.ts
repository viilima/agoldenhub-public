import fs from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, test, vi } from 'vitest';
import type { App } from '../../src/base/index.js';

const { root } = await vi.hoisted(async () => {
	const { tempDir, writeCatalog } = await import('../support/fixtures.js');
	const root = tempDir();
	writeCatalog(`${root}/page`);
	return { root };
});
// the catalog is read from a temporary page folder, as the Linux side
vi.mock('../../src/base/index.js', async (load) => ({
	...(await load<typeof import('../../src/base/index.js')>()),
	UI_BUILD: `${root}/page`,
	LNX: true
}));

const C = await import('../../src/core/catalog.js');
afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});

const entry = (over: Partial<App>): App => ({
	key: 'k',
	name: 'K',
	icon: '',
	desc: '',
	repo: 'r',
	on: [],
	...over
});

describe('prepare', () => {
	const winFile = { exe: 'K.exe', folder: 'K', data: 'K' };
	const linuxFile = { file: 'K.AppImage', data: 'kdata', home: 'share' };
	test('lists the systems an app has, in a fixed order', () => {
		const a = entry({ win: winFile, linux: linuxFile, android: { package: 'p', apk: 'a' } });
		C.prepare(a, false);
		expect(a.on).toEqual(['Windows', 'Linux', 'Android']);
		expect(a.win).toBe(winFile); // Windows: unchanged
	});
	test('Linux: the AppImage takes the place of the exe, its settings folder that of the folder', () => {
		const a = entry({ win: winFile, linux: linuxFile });
		C.prepare(a, true);
		expect(a.win).toEqual({ exe: 'K.AppImage', folder: 'kdata', data: 'kdata', home: 'share' });
		expect(a.on).toEqual(['Windows', 'Linux']);
	});
	test('Linux: an app without a Linux file, or one that updates itself, has nothing here', () => {
		const winOnly = entry({ win: winFile });
		C.prepare(winOnly, true);
		expect(winOnly.win).toBeNull();
		expect(winOnly.on).toEqual(['Windows']);
		const self = entry({ win: winFile, linux: linuxFile, source: 'self' });
		C.prepare(self, true);
		expect(self.win).toBeNull();
	});
	test('a second prepare does not add the systems twice', () => {
		const a = entry({ linux: linuxFile });
		C.prepare(a, false);
		C.prepare(a, false);
		expect(a.on).toEqual(['Linux']);
	});
});

describe('loadCatalog', () => {
	test('is empty before it is loaded, and two loads at once read it once', async () => {
		expect(C.APPS).toEqual([]);
		await Promise.all([C.loadCatalog(), C.loadCatalog()]);
		expect(C.APPS.map((a) => a.key)).toEqual(['timer', 'winonly', 'selfy']);
	});
	test('the lookups work on what was loaded (Linux)', () => {
		expect(C.installable().map((a) => a.key)).toEqual(['timer']);
		const timer = C.findApp('timer');
		expect(C.isHere(timer)).toBe(true);
		expect(C.isHere(C.findApp('winonly'))).toBe(false);
		expect(C.isHere(undefined)).toBe(false);
		expect(C.findApp('nope')).toBeUndefined();
		if (C.isHere(timer)) expect(C.folderKey(timer)).toBe('agoldentimer');
	});
	test('adminCan keeps only the text lines, [] for an app not listed or listed wrongly', () => {
		expect(C.adminCan('timer')).toEqual(['Keep the PC awake']);
		expect(C.adminCan('winonly')).toEqual([]);
		expect(C.adminCan('selfy')).toEqual([]);
	});
	test('a catalog that is not a list of apps is refused', async () => {
		fs.writeFileSync(path.join(root, 'page', 'catalog.json'), JSON.stringify([{ name: 'no key' }]));
		vi.resetModules();
		const fresh = await import('../../src/core/catalog.js');
		await expect(fresh.loadCatalog()).rejects.toThrow('catalog.json is not a list of apps.');
		expect(fresh.APPS).toEqual([]);
	});
	test('a missing admin-can.json is refused too (the app ships it)', async () => {
		fs.writeFileSync(path.join(root, 'page', 'catalog.json'), '[]');
		fs.rmSync(path.join(root, 'page', 'admin-can.json'));
		vi.resetModules();
		const fresh = await import('../../src/core/catalog.js');
		await expect(fresh.loadCatalog()).rejects.toMatchObject({ code: 'ENOENT' });
	});
});
