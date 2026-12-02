import fs from 'node:fs';
import path from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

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

describe('moveSettings', () => {
	const from = path.join(root, 'move', 'old'),
		to = path.join(root, 'move', 'new');
	beforeEach(() => {
		fs.rmSync(path.join(root, 'move'), { recursive: true, force: true });
		fs.mkdirSync(to, { recursive: true });
		put(from, 'Preferences', 'abc');
		put(from, 'Local Storage/leveldb/000003.log', 'timers');
	});
	afterEach(() => {
		vi.restoreAllMocks();
	});
	test('copied, noted with its date, then the old folder removed', () => {
		home.moveSettings(from, to, {}, new Date('2026-12-02T00:00:00Z'));
		expect(fs.readFileSync(path.join(to, 'Local Storage/leveldb/000003.log'), 'utf8')).toBe(
			'timers'
		);
		expect(fs.readFileSync(path.join(to, home.NOTE), 'utf8')).toContain(
			`from ${from} on 2026-12-02T00:00:00.000Z`
		);
		expect(fs.existsSync(from)).toBe(false);
	});
	test('by default sizes are checked: a copy of the right size but other bytes counts as moved', () => {
		vi.spyOn(fs, 'cpSync').mockImplementationOnce((_src, dest) => {
			put(String(dest), 'Preferences', 'xyz');
			put(String(dest), 'Local Storage/leveldb/000003.log', 'TIMERS');
		});
		home.moveSettings(from, to);
		expect(fs.existsSync(from)).toBe(false);
	});
	test('thorough: other bytes keep the old folder, and the half copy is cleared', () => {
		vi.spyOn(fs, 'cpSync').mockImplementationOnce((_src, dest) => {
			put(String(dest), 'Preferences', 'xyz');
		});
		expect(() => {
			home.moveSettings(from, to, { thorough: true });
		}).toThrow("the copy didn't match");
		expect(fs.readFileSync(path.join(from, 'Preferences'), 'utf8')).toBe('abc');
		expect(fs.readdirSync(to)).toEqual([]);
	});
	test('thorough: a copy that stops half way is cleared, and the next try moves everything', () => {
		vi.spyOn(fs, 'cpSync').mockImplementationOnce((_src, dest) => {
			put(String(dest), 'Preferences', 'abc');
			throw new Error('file locked');
		});
		expect(() => {
			home.moveSettings(from, to, { thorough: true });
		}).toThrow('file locked');
		expect(fs.readdirSync(to)).toEqual([]);
		home.moveSettings(from, to, { thorough: true });
		expect(fs.readFileSync(path.join(to, 'Preferences'), 'utf8')).toBe('abc');
		expect(fs.existsSync(from)).toBe(false);
	});
	test('without thorough a half copy stays where it stopped', () => {
		vi.spyOn(fs, 'cpSync').mockImplementationOnce((_src, dest) => {
			put(String(dest), 'Preferences', 'abc');
			throw new Error('file locked');
		});
		expect(() => {
			home.moveSettings(from, to);
		}).toThrow('file locked');
		expect(fs.readdirSync(to)).toEqual(['Preferences']);
	});
});
