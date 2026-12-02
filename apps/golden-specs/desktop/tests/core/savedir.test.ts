import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { tempDir } from '../support/fixtures.js';

vi.mock('electron', () => ({ app: { getPath: () => '', getName: () => 'aGoldenSpecs' } }));

const { createSaveDir, moveAll } = await import('../../src/core/savedir.js');
const { countFiles } = await import('@agoldenhub/desktop-kit/base');

const root = tempDir();
afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});

let n = 0;
/** a fresh app: its own Settings, default Files folder and one older default (Downloads/aGoldenSpecs) */
function fresh() {
	const base = path.join(root, `case${++n}`);
	const p = {
		settings: path.join(base, 'Settings'),
		home: path.join(base, 'aGolden', 'aGoldenSpecs', 'Files'),
		old: path.join(base, 'Downloads', 'aGoldenSpecs')
	};
	fs.mkdirSync(p.settings, { recursive: true });
	const dir = createSaveDir({
		settings: () => p.settings,
		home: () => p.home,
		legacy: () => [p.old]
	});
	return { ...p, dir, json: path.join(p.settings, 'savedir.json') };
}
const put = (file: string, text = 'x'): void => {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, text);
};
const readJson = (file: string): unknown => JSON.parse(fs.readFileSync(file, 'utf8'));

beforeEach(() => {
	vi.clearAllMocks();
});

describe('the folder in use', () => {
	test('no savedir.json: the default, not custom', () => {
		const a = fresh();
		expect([a.dir.dir(), a.dir.custom()]).toEqual([a.home, false]);
	});
	test('a picked folder from savedir.json (the released format)', () => {
		const a = fresh();
		const mine = path.join(root, 'picked');
		fs.mkdirSync(mine, { recursive: true });
		put(a.json, JSON.stringify({ dir: mine }));
		expect([a.dir.dir(), a.dir.custom()]).toEqual([mine, true]);
	});
	test('a picked folder that is gone: the default until it is back', () => {
		const a = fresh();
		const usb = path.join(root, 'usb-key');
		put(a.json, JSON.stringify({ dir: usb }));
		expect([a.dir.dir(), a.dir.custom()]).toEqual([a.home, false]);
		fs.mkdirSync(usb);
		expect(a.dir.dir()).toBe(usb);
	});
	test.each(['not json', '[]', '{"dir": 5}', '{"dir": "relative/path"}'])(
		'a broken savedir.json (%s): the default',
		(text) => {
			const a = fresh();
			put(a.json, text);
			expect(a.dir.dir()).toBe(a.home);
		}
	);
	test('an older default with files stays in use, and is written down', async () => {
		const a = fresh();
		put(path.join(a.old, 'report.html'));
		expect([a.dir.dir(), a.dir.custom()]).toEqual([a.old, true]);
		await vi.waitFor(() => {
			expect(readJson(a.json)).toEqual({ dir: a.old });
		});
	});
	test('"use the default" lasts: an older default with files is not taken back at the next start', () => {
		const a = fresh();
		put(path.join(a.old, 'report.txt'));
		put(a.json, JSON.stringify({ dir: '' }));
		expect([a.dir.dir(), a.dir.custom()]).toEqual([a.home, false]);
		a.dir.forget();
		expect(a.dir.dir()).toBe(a.home);
	});
	test('an empty older default is not used', () => {
		const a = fresh();
		fs.mkdirSync(a.old, { recursive: true });
		expect(a.dir.dir()).toBe(a.home);
	});
});

describe('changing it', () => {
	test('choose writes { dir }; choosing the default or reset writes ""', async () => {
		const a = fresh();
		const mine = path.join(root, 'mine');
		fs.mkdirSync(mine);
		await a.dir.choose(mine);
		expect([readJson(a.json), a.dir.dir()]).toEqual([{ dir: mine }, mine]);
		await a.dir.choose(a.home);
		expect(readJson(a.json)).toEqual({ dir: '' });
		await a.dir.choose(mine);
		await a.dir.reset();
		expect([readJson(a.json), a.dir.custom()]).toEqual([{ dir: '' }, false]);
	});
	test('own folders: the default, an older default, inside them; not a folder you picked', () => {
		const a = fresh();
		expect([
			a.dir.isOwn(a.home),
			a.dir.isOwn(path.join(a.home, 'sub')),
			a.dir.isOwn(a.old),
			a.dir.isOwn(root)
		]).toEqual([true, true, true, false]);
	});
});

describe('moving files', () => {
	test('everything moves, a taken name gets (2), the emptied folder goes', () => {
		const from = path.join(root, 'mv-from');
		const to = path.join(root, 'mv-to');
		put(path.join(from, 'a.html'), 'new');
		put(path.join(from, 'sub', 'b.png'), 'bb');
		put(path.join(to, 'a.html'), 'old');
		expect(countFiles(from)).toEqual({ n: 2, bytes: 5 });
		expect(moveAll(from, to)).toEqual({ moved: 2, failed: [] });
		expect(fs.readFileSync(path.join(to, 'a (2).html'), 'utf8')).toBe('new');
		expect(fs.readFileSync(path.join(to, 'a.html'), 'utf8')).toBe('old');
		expect(fs.existsSync(path.join(to, 'sub', 'b.png'))).toBe(true);
		expect(fs.existsSync(from)).toBe(false);
	});
	test('not into a folder inside the old one, not onto itself', () => {
		const from = path.join(root, 'mv-self');
		put(path.join(from, 'a.html'));
		expect(moveAll(from, path.join(from, 'inner')).moved).toBe(0);
		expect(moveAll(from, from).moved).toBe(0);
		expect(fs.existsSync(path.join(from, 'a.html'))).toBe(true);
	});
});
