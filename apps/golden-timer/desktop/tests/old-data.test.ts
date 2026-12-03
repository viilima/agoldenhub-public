import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

vi.mock('electron', () => ({}));
const { bringOverWindows, DEFAULT_HOST, linuxDone, linuxItems, NOTE, pageHost, windowsPlaces } =
	await import('../src/old-data.js');

let dir = '';
beforeEach(() => {
	dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agtimer-old-'));
});
afterEach(() => {
	vi.restoreAllMocks();
	fs.rmSync(dir, { recursive: true, force: true });
});
const at = (...p: string[]) => path.join(dir, ...p);
function put(file: string, text: string | Buffer = 'x', mtime?: Date): void {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, text);
	if (mtime) fs.utimesSync(file, mtime, mtime);
}

test('the page opens at the old address, or the one page-host.txt names when it is a local one', () => {
	expect(pageHost(at('data'))).toBe(DEFAULT_HOST);
	put(at('data', 'page-host.txt'), '127.0.0.1:5000\n');
	expect(pageHost(at('data'))).toBe('127.0.0.1:5000');
	put(at('data', 'page-host.txt'), 'evil.example:80');
	expect(pageHost(at('data'))).toBe(DEFAULT_HOST);
});

test('Windows: the places the old runtime kept its storage', () => {
	const places = windowsPlaces('R', 'L', path.join('D', 'aGoldenTimer.exe'));
	const tail = path.join('EBWebView', 'Default', 'Local Storage', 'leveldb');
	expect(places).toContain(path.join('R', 'aGoldenTimer.exe', tail));
	expect(places).toContain(path.join('L', 'aGoldenTimer', tail));
	expect(places).toContain(path.join('D', 'aGoldenTimer.exe.WebView2', tail));
});

test('Windows: the storage used last is copied in once, with the address its keys belong to', () => {
	const older = at('old1'),
		newer = at('old2');
	put(path.join(older, '000003.log'), '_http://localhost:47813 old', new Date('2025-01-01'));
	put(path.join(newer, '000005.ldb'), '_http://localhost:47900 a _http://localhost:47900 b');
	put(path.join(newer, 'LOCK'), '');
	const data = at('Settings');
	expect(bringOverWindows(data, [older, newer, at('missing')])).toBe(newer);
	const copied = at('Settings', 'Local Storage', 'leveldb');
	expect(fs.readdirSync(copied)).toEqual(['000005.ldb']);
	expect(fs.readFileSync(at('Settings', 'page-host.txt'), 'utf8')).toBe('localhost:47900');
	expect(fs.readFileSync(at('Settings', NOTE), 'utf8')).toContain(newer);
	// never twice
	fs.rmSync(copied, { recursive: true });
	expect(bringOverWindows(data, [newer])).toBe('');
});

test('Windows: a copy that stops at a locked file leaves nothing, and the next start copies it all', () => {
	const old = at('old');
	put(path.join(old, '000005.ldb'), 'a');
	put(path.join(old, '000007.log'), 'b');
	const data = at('Settings');
	const copyFileSync = fs.copyFileSync.bind(fs);
	let copies = 0;
	const spy = vi.spyOn(fs, 'copyFileSync').mockImplementation((from, to) => {
		if (++copies === 2) throw new Error('EBUSY: locked');
		copyFileSync(from, to);
	});
	expect(bringOverWindows(data, [old])).toBe('');
	expect(fs.readdirSync(at('Settings', 'Local Storage'))).toEqual([]);
	expect(fs.existsSync(at('Settings', NOTE))).toBe(false);
	spy.mockRestore();
	expect(bringOverWindows(data, [old])).toBe(old);
	expect(fs.readdirSync(at('Settings', 'Local Storage', 'leveldb')).sort()).toEqual([
		'000005.ldb',
		'000007.log'
	]);
});

test('Windows: nothing is copied over storage this version already has, or when there is none', () => {
	put(at('Settings', 'Local Storage', 'leveldb', '000001.log'), 'mine');
	put(at('old', '000003.log'), 'old');
	expect(bringOverWindows(at('Settings'), [at('old')])).toBe('');
	expect(bringOverWindows(at('Empty'), [at('missing')])).toBe('');
});

function oldDatabase(file: string, rows: [string, string | Buffer][]): void {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	const db = new DatabaseSync(file);
	db.exec(
		'CREATE TABLE ItemTable (key TEXT UNIQUE ON CONFLICT REPLACE PRIMARY KEY NOT NULL, value BLOB NOT NULL)'
	);
	const add = db.prepare('INSERT INTO ItemTable VALUES (?, ?)');
	for (const [k, v] of rows) add.run(k, v);
	db.close();
}

test('Linux: every key of the old storage file used last, read from a copy', () => {
	const file = at('share', 'aGoldenTimer', 'localstorage', 'http_localhost_47813.localstorage');
	oldDatabase(file, [
		['ff.coin', Buffer.from('{"h":3}', 'utf16le')],
		['ff.tab', '"flip"']
	]);
	const before = fs.readFileSync(file);
	const old = linuxItems(at('Settings'), at('share'));
	expect(old).toEqual({ from: file, items: { 'ff.coin': '{"h":3}', 'ff.tab': '"flip"' } });
	expect(fs.readFileSync(file)).toEqual(before);
	expect(fs.readdirSync(at('Settings'))).toEqual([]);
});

test('Linux: nothing once it was done, and nothing without an old file', () => {
	expect(linuxItems(at('Settings'), at('share'))).toBeNull();
	oldDatabase(at('share', 'aGoldenTimer', 'localstorage', 'http_localhost_47813.localstorage'), [
		['ff.tab', '"set"']
	]);
	fs.mkdirSync(at('Settings'));
	linuxDone(at('Settings'), 'the old file');
	expect(fs.readFileSync(at('Settings', NOTE), 'utf8')).toContain('the old file');
	expect(linuxItems(at('Settings'), at('share'))).toBeNull();
});
