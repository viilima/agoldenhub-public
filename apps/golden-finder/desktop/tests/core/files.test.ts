// Saving into a real temporary folder (filesDir() points there), fetch stubbed
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { answer, bodyOf, bytesOf, redirect, tempDir } from '../support/fixtures.js';
// names resolve to public addresses, except rebind.* (a public name pointing at the home network)
vi.mock('../../src/core/resolve.js', () => ({
	resolvesPublic: (host: string) => Promise.resolve(!host.startsWith('rebind.'))
}));

const M = vi.hoisted(() => ({ dir: '' }));
vi.mock('../../src/platform/index.js', () => ({ filesDir: () => M.dir }));

const { insideDir, numbered, safeName, saveData, saveUrl } =
	await import('../../src/core/files.js');
const { MAX_BYTES } = await import('../../src/core/web.js');

const root = tempDir();
let n = 0;
beforeEach(() => {
	M.dir = path.join(root, `Files-${++n}`);
});
afterEach(() => {
	vi.unstubAllGlobals();
});
afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});
const list = (): string[] => (fs.existsSync(M.dir) ? fs.readdirSync(M.dir).sort() : []);
const PIC = 'https://img.example.com/a.jpg';
const serve = (make: (url: string) => Response): void => {
	vi.stubGlobal('fetch', (url: string) => Promise.resolve(make(url)));
};

describe('safeName', () => {
	test.each([
		['cat.jpg', 'cat.jpg'],
		['../../etc/passwd', '.._.._etc_passwd'],
		['a\\b/c:d*e?f"g<h>i|j.png', 'a_b_c_d_e_f_g_h_i_j.png'],
		['tab\there\u0000.jpg', 'tab_here_.jpg'],
		['..', 'file'],
		['.', 'file'],
		['', 'file'],
		['name. . ', 'name'],
		['CON', '_CON'],
		['nul.txt', '_nul.txt'],
		['console.jpg', 'console.jpg']
	])('%j → %j', (from, to) => {
		expect(safeName(from)).toBe(to);
	});
	test('at most 200 bytes, the extension kept', () => {
		const n = safeName(`${'x'.repeat(300)}.jpg`);
		expect(n).toHaveLength(200);
		expect(n.endsWith('.jpg')).toBe(true);
	});
	test('names in other scripts are cut by their bytes, between characters', () => {
		const n = safeName(`${'写真'.repeat(100)}😀.jpg`);
		expect(Buffer.byteLength(n)).toBeLessThanOrEqual(200);
		expect(n.endsWith('😀.jpg')).toBe(true);
		expect(n).not.toMatch(/\uFFFD/);
	});
});

describe('numbered', () => {
	test('the number before the extension', () => {
		expect(numbered('a.jpg', 1)).toBe('a.jpg');
		expect(numbered('a.jpg', 2)).toBe('a (2).jpg');
		expect(numbered('a.tar.gz', 3)).toBe('a (3).tar.gz');
		expect(numbered('noext', 2)).toBe('noext (2)');
	});
});

describe('insideDir', () => {
	const dir = path.resolve('/x/Files');
	test.each([
		[path.join(dir, 'a.jpg'), true],
		[path.join(dir, 'sub', 'a.jpg'), true],
		[dir, false],
		[path.resolve('/x/Files2/a.jpg'), false],
		[path.join(dir, '..', 'y', 'a.jpg'), false],
		[`${dir}${path.sep}..${path.sep}a.jpg`, false],
		[path.join(dir, '..file'), true],
		['', false]
	])('%s → %s', (p, inside) => {
		expect(insideDir(dir, p)).toBe(inside);
	});
});

describe('saveData', () => {
	test('writes the bytes, never over a file that is there', async () => {
		const first = await saveData(bytesOf(3, 1), 'pic.jpg');
		const second = await saveData(bytesOf(2, 2), 'pic.jpg');
		expect(first).toEqual({ path: path.join(M.dir, 'pic.jpg'), name: 'pic.jpg' });
		expect(second).toEqual({ path: path.join(M.dir, 'pic (2).jpg'), name: 'pic (2).jpg' });
		expect([...fs.readFileSync(path.join(M.dir, 'pic.jpg'))]).toEqual([1, 1, 1]);
		expect([...fs.readFileSync(path.join(M.dir, 'pic (2).jpg'))]).toEqual([2, 2]);
	});
	test('an unsafe name stays inside the folder', async () => {
		const got = await saveData(bytesOf(1), '../../escape.jpg');
		expect(got).toMatchObject({ name: '.._.._escape.jpg' });
		expect(list()).toEqual(['.._.._escape.jpg']);
	});
	test('a folder that cannot be made: write', async () => {
		fs.writeFileSync(path.join(root, `blocker-${n}`), '');
		M.dir = path.join(root, `blocker-${n}`, 'Files');
		expect(await saveData(bytesOf(1), 'a.jpg')).toEqual({ error: 'write' });
	});
});

describe('saveUrl', () => {
	test('downloads into the folder, renamed from .part when whole', async () => {
		serve(() => answer(200, {}, [bytesOf(2, 5), bytesOf(1, 6)]));
		expect(await saveUrl(PIC, 'a.jpg', '')).toEqual({
			path: path.join(M.dir, 'a.jpg'),
			name: 'a.jpg'
		});
		expect([...fs.readFileSync(path.join(M.dir, 'a.jpg'))]).toEqual([5, 5, 6]);
		expect(list()).toEqual(['a.jpg']);
	});
	test('never over a file that is there', async () => {
		fs.mkdirSync(M.dir, { recursive: true });
		fs.writeFileSync(path.join(M.dir, 'a.jpg'), 'mine');
		serve(() => answer(200, {}, [bytesOf(1)]));
		expect(await saveUrl(PIC, 'a.jpg', '')).toMatchObject({ name: 'a (2).jpg' });
		expect(fs.readFileSync(path.join(M.dir, 'a.jpg'), 'utf8')).toBe('mine');
	});
	test("another program's unfinished download (a.jpg.part) is never touched", async () => {
		fs.mkdirSync(M.dir, { recursive: true });
		fs.writeFileSync(path.join(M.dir, 'a.jpg.part'), 'theirs');
		serve(() => answer(200, {}, [bytesOf(2, 5)]));
		expect(await saveUrl(PIC, 'a.jpg', '')).toEqual({ error: 'write' });
		expect(fs.readFileSync(path.join(M.dir, 'a.jpg.part'), 'utf8')).toBe('theirs');
		expect(list()).toEqual(['a.jpg.part']);
	});
	test('a private address, also after a redirect: bad-url, nothing written', async () => {
		expect(await saveUrl('http://10.0.0.2/a.jpg', 'a.jpg', '')).toEqual({ error: 'bad-url' });
		serve(() => redirect('http://127.0.0.1/a.jpg'));
		expect(await saveUrl(PIC, 'a.jpg', '')).toEqual({ error: 'bad-url' });
		expect(list()).toEqual([]);
	});
	test('a status that is not ok: http-<status>', async () => {
		serve(() => answer(403));
		expect(await saveUrl(PIC, 'a.jpg', '')).toEqual({ error: 'http-403' });
		expect(list()).toEqual([]);
	});
	test('too big by content-length', async () => {
		serve(() => answer(200, { 'content-length': String(MAX_BYTES + 1) }));
		expect(await saveUrl(PIC, 'a.jpg', '')).toEqual({ error: 'too-big' });
		expect(list()).toEqual([]);
	});
	test('the network fails halfway: the .part and the claimed name are removed', async () => {
		serve(() => new Response(bodyOf([bytesOf(4)], new Error('reset')), { status: 200 }));
		expect(await saveUrl(PIC, 'a.jpg', '')).toEqual({ error: 'network' });
		expect(list()).toEqual([]);
	});
	test('no answer at all: network', async () => {
		vi.stubGlobal('fetch', () => Promise.reject(new TypeError('fetch failed')));
		expect(await saveUrl(PIC, 'a.jpg', '')).toEqual({ error: 'network' });
	});
});
