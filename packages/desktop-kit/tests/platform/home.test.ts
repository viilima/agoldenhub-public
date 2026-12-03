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

describe('moveInto', () => {
	const at = (...p: string[]): string => path.join(root, 'move', ...p);
	const write = (file: string, text = 'x'): void => {
		fs.mkdirSync(path.dirname(file), { recursive: true });
		fs.writeFileSync(file, text);
	};
	/** what aGoldenTimer asks for: byte-for-byte checks, a failed copy cleared */
	const strict = { bytes: true, clear: true };
	beforeEach(() => {
		vi.restoreAllMocks();
		fs.rmSync(at(), { recursive: true, force: true });
	});

	test('the old folder is moved in once, checked, noted, then removed; caches stay behind', () => {
		write(at('old', 'Local Storage', 'leveldb', '000003.log'), 'timers');
		write(at('old', 'Preferences'), '{}');
		write(at('old', 'Cache', 'data_0'), 'cache');
		write(at('old', 'SingletonLock'));
		expect(
			home.moveInto([at('old')], at('new'), { ...strict, at: new Date('2026-12-02T00:00:00Z') })
		).toBe(at('new'));
		expect(fs.readFileSync(at('new', 'Local Storage', 'leveldb', '000003.log'), 'utf8')).toBe(
			'timers'
		);
		expect(fs.existsSync(at('new', 'Cache'))).toBe(false);
		expect(fs.existsSync(at('new', 'SingletonLock'))).toBe(false);
		expect(fs.readFileSync(at('new', home.NOTE), 'utf8')).toContain(
			`from ${at('old')} on 2026-12-02T00:00:00.000Z`
		);
		expect(fs.existsSync(at('old'))).toBe(false);
	});

	test('nothing to move: the new folder is made and used', () => {
		expect(home.moveInto([at('missing')], at('new'))).toBe(at('new'));
		expect(fs.statSync(at('new')).isDirectory()).toBe(true);
	});

	test('a copy that fails keeps the old folder in use for this run', () => {
		write(at('old', 'Preferences'), '{}');
		vi.spyOn(fs, 'cpSync').mockImplementationOnce(() => {
			throw new Error('disk full');
		});
		expect(home.moveInto([at('old')], at('new'))).toBe(at('old'));
		expect(fs.existsSync(at('old', 'Preferences'))).toBe(true);
		expect(fs.existsSync(at('new', home.NOTE))).toBe(false);
	});

	test('with clear, a copy that stops half way is cleared, and the next start moves everything', () => {
		write(at('old', 'Preferences'), '{}');
		write(at('old', 'Local Storage', 'leveldb', '000003.log'), 'timers');
		vi.spyOn(fs, 'cpSync').mockImplementationOnce((_src, dest) => {
			write(path.join(String(dest), 'Preferences'), '{}');
			throw new Error('file locked');
		});
		expect(home.moveInto([at('old')], at('new'), strict)).toBe(at('old'));
		expect(fs.readdirSync(at('new'))).toEqual([]);
		expect(home.moveInto([at('old')], at('new'), strict)).toBe(at('new'));
		expect(fs.readFileSync(at('new', 'Local Storage', 'leveldb', '000003.log'), 'utf8')).toBe(
			'timers'
		);
		expect(fs.existsSync(at('old'))).toBe(false);
	});

	test('without clear, a half copy stays and the old folder keeps being used', () => {
		write(at('old', 'Preferences'), '{}');
		vi.spyOn(fs, 'cpSync').mockImplementationOnce((_src, dest) => {
			write(path.join(String(dest), 'Preferences'), '{}');
			throw new Error('file locked');
		});
		expect(home.moveInto([at('old')], at('new'))).toBe(at('old'));
		expect(fs.readdirSync(at('new'))).toEqual(['Preferences']);
	});

	test('with bytes, a copied file of the right size but other bytes keeps the old folder', () => {
		write(at('old', 'Preferences'), 'abc');
		vi.spyOn(fs, 'cpSync').mockImplementationOnce((_src, dest) => {
			write(path.join(String(dest), 'Preferences'), 'xyz');
		});
		expect(home.moveInto([at('old')], at('new'), strict)).toBe(at('old'));
		expect(fs.readFileSync(at('old', 'Preferences'), 'utf8')).toBe('abc');
	});

	test("a new folder that can't be made gives ''", () => {
		write(at('file'));
		expect(home.moveInto([], at('file', 'Settings'))).toBe('');
	});
});
