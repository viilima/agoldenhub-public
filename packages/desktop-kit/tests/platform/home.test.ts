import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	return { root: tempDir() };
});
// the home folder, without changing HOME for every other test in this process
vi.mock('node:os', async (load) => {
	const os = await load<typeof import('node:os')>();
	return { ...os, default: { ...os, homedir: () => `${root}/home` } };
});
const M = vi.hoisted(() => ({ userData: '' }));
vi.mock('electron', () => ({
	app: {
		getName: () => 'aGoldenX Private',
		getPath: (name: string) => path.join(root, name),
		setPath: (name: string, p: string) => {
			if (name === 'userData') M.userData = p;
		}
	}
}));

const home = await import('../../src/platform/home.js');
const now = path.join(root, 'home', 'aGolden', 'aGoldenX', 'Settings');
// the settings folder Electron used before: appData/<app.getName()>
const old = path.join(root, 'appData', 'aGoldenX Private');
const put = (dir: string, rel: string, text: string): void => {
	fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
	fs.writeFileSync(path.join(dir, rel), text);
};

afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});
beforeEach(() => {
	fs.rmSync(path.join(root, 'home'), { recursive: true, force: true });
	fs.rmSync(path.join(root, 'appData'), { recursive: true, force: true });
	M.userData = '';
});

describe.runIf(process.platform === 'linux')('setupHome', () => {
	test('the folder is ~/aGolden/<plain name>/Settings, made, and becomes userData', () => {
		expect(home.homeName()).toBe('aGoldenX');
		expect(home.setupHome()).toBe(now);
		expect(fs.statSync(now).isDirectory()).toBe(true);
		expect(M.userData).toBe(now);
	});
	test('the old settings move once: copied, checked, noted, the old folder removed', () => {
		put(old, 'tray.json', '{"min":true}');
		put(old, 'Local Storage/leveldb/000003.log', 'agn.s');
		put(old, 'Cache/big', 'skip me');
		put(old, 'running.json', '{}');
		expect(home.setupHome()).toBe(now);
		expect(fs.readFileSync(path.join(now, 'tray.json'), 'utf8')).toBe('{"min":true}');
		expect(fs.readFileSync(path.join(now, 'Local Storage/leveldb/000003.log'), 'utf8')).toBe(
			'agn.s'
		);
		expect(fs.existsSync(path.join(now, 'Cache'))).toBe(false);
		expect(fs.existsSync(path.join(now, 'running.json'))).toBe(false);
		expect(fs.readFileSync(path.join(now, home.NOTE), 'utf8')).toContain(old);
		expect(fs.existsSync(old)).toBe(false);
	});
	test('a folder that already has settings is never written over by an old one', () => {
		put(now, 'tray.json', 'new');
		put(old, 'tray.json', 'old');
		expect(home.setupHome()).toBe(now);
		expect(fs.readFileSync(path.join(now, 'tray.json'), 'utf8')).toBe('new');
		expect(fs.existsSync(old)).toBe(true);
	});
	test('an old folder with only caches in it is left alone', () => {
		put(old, 'GPUCache/x', 'x');
		home.setupHome();
		expect(fs.existsSync(path.join(now, home.NOTE))).toBe(false);
	});
});

describe('listFiles', () => {
	test('every file with its size, the skipped names left out', () => {
		const d = path.join(root, 'list');
		put(d, 'a.txt', 'abc');
		put(d, 'sub/b.txt', 'de');
		put(d, 'LOCK', '');
		expect(Object.fromEntries(home.listFiles(d))).toEqual({ 'a.txt': 3, 'sub/b.txt': 2 });
	});
});
