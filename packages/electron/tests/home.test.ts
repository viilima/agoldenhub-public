import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

vi.mock('electron', () => ({ app: {} }));
const { moveInto, MOVED_NOTE } = await import('../src/home.js');

let dir = '';
beforeEach(() => {
	dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agelectron-home-'));
});
afterEach(() => {
	vi.restoreAllMocks();
	fs.rmSync(dir, { recursive: true, force: true });
});

const at = (...p: string[]) => path.join(dir, ...p);
function put(file: string, text = 'x'): void {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, text);
}

test('the old folder is moved in once, checked, noted, then removed; caches stay behind', () => {
	put(at('old', 'Local Storage', 'leveldb', '000003.log'), 'timers');
	put(at('old', 'Preferences'), '{}');
	put(at('old', 'Cache', 'data_0'), 'cache');
	put(at('old', 'SingletonLock'));
	expect(moveInto([at('old')], at('new'), new Date('2026-12-02T00:00:00Z'))).toBe(at('new'));
	expect(fs.readFileSync(at('new', 'Local Storage', 'leveldb', '000003.log'), 'utf8')).toBe(
		'timers'
	);
	expect(fs.existsSync(at('new', 'Preferences'))).toBe(true);
	expect(fs.existsSync(at('new', 'Cache'))).toBe(false);
	expect(fs.existsSync(at('new', 'SingletonLock'))).toBe(false);
	expect(fs.readFileSync(at('new', MOVED_NOTE), 'utf8')).toContain(
		`from ${at('old')} on 2026-12-02T00:00:00.000Z`
	);
	expect(fs.existsSync(at('old'))).toBe(false);
});

test('a new folder already in use is kept, and the old one left alone', () => {
	put(at('new', 'Preferences'), 'mine');
	put(at('old', 'Preferences'), 'older');
	expect(moveInto([at('old')], at('new'))).toBe(at('new'));
	expect(fs.readFileSync(at('new', 'Preferences'), 'utf8')).toBe('mine');
	expect(fs.readFileSync(at('old', 'Preferences'), 'utf8')).toBe('older');
});

test('nothing to move: the new folder is made and used', () => {
	expect(moveInto([at('missing')], at('new'))).toBe(at('new'));
	expect(fs.statSync(at('new')).isDirectory()).toBe(true);
});

test('a copy that fails keeps the old folder in use for this run', () => {
	put(at('old', 'Preferences'), '{}');
	vi.spyOn(fs, 'cpSync').mockImplementationOnce(() => {
		throw new Error('disk full');
	});
	expect(moveInto([at('old')], at('new'))).toBe(at('old'));
	expect(fs.existsSync(at('old', 'Preferences'))).toBe(true);
	expect(fs.existsSync(at('new', MOVED_NOTE))).toBe(false);
});

test('a copy that stops half way is cleared, and the next start moves everything', () => {
	put(at('old', 'Preferences'), '{}');
	put(at('old', 'Local Storage', 'leveldb', '000003.log'), 'timers');
	vi.spyOn(fs, 'cpSync').mockImplementationOnce((src, dest) => {
		put(path.join(String(dest), 'Preferences'), '{}');
		throw new Error('file locked');
	});
	expect(moveInto([at('old')], at('new'))).toBe(at('old'));
	expect(fs.readdirSync(at('new'))).toEqual([]);
	expect(moveInto([at('old')], at('new'))).toBe(at('new'));
	expect(fs.readFileSync(at('new', 'Local Storage', 'leveldb', '000003.log'), 'utf8')).toBe(
		'timers'
	);
	expect(fs.existsSync(at('old'))).toBe(false);
});

test('a copied file of the right size but other bytes keeps the old folder', () => {
	put(at('old', 'Preferences'), 'abc');
	vi.spyOn(fs, 'cpSync').mockImplementationOnce((src, dest) => {
		put(path.join(String(dest), 'Preferences'), 'xyz');
	});
	expect(moveInto([at('old')], at('new'))).toBe(at('old'));
	expect(fs.readFileSync(at('old', 'Preferences'), 'utf8')).toBe('abc');
});

test("a new folder that can't be made gives ''", () => {
	put(at('file'));
	expect(moveInto([], at('file', 'Settings'))).toBe('');
});
