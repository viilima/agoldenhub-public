import fs from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import { below, fileInside, safeName, saveInto } from '../../src/core/files.js';
import { tempDir } from '../support/fixtures.js';

const root = tempDir();
afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});

describe('safeName', () => {
	test.each([
		['../../etc/passwd', '_.._etc_passwd'],
		['a:b*c?.html', 'a_b_c_.html'],
		['line\nbreak.txt', 'line_break.txt'],
		['..', 'file'],
		['report. ', 'report'],
		['', 'file'],
		['CON.txt', '_CON.txt'],
		['nul', '_nul']
	])('%j → %j', (from, to) => {
		expect(safeName(from)).toBe(to);
	});
	test('a long name keeps its end (the extension)', () => {
		const n = safeName(`${'x'.repeat(300)}.html`);
		expect([n.length, n.endsWith('.html')]).toEqual([180, true]);
	});
});

describe('saveInto', () => {
	test('makes the folder and writes the file', async () => {
		const dir = path.join(root, 'new', 'Files');
		const r = await saveInto(dir, 'specs.html', new Uint8Array([104, 105]));
		expect(r).toEqual({ path: path.join(dir, 'specs.html'), name: 'specs.html' });
		expect(fs.readFileSync(r.path, 'utf8')).toBe('hi');
	});
	test('never overwrites: a taken name gets (2), then (3)', async () => {
		const dir = path.join(root, 'taken');
		const names = [];
		for (let i = 0; i < 3; i++)
			names.push((await saveInto(dir, 'a.txt', new Uint8Array([48 + i]))).name);
		expect(names).toEqual(['a.txt', 'a (2).txt', 'a (3).txt']);
		expect(fs.readFileSync(path.join(dir, 'a.txt'), 'utf8')).toBe('0');
	});
	test('a folder part in the name stays inside the folder', async () => {
		const dir = path.join(root, 'inside');
		const r = await saveInto(dir, '../escape.txt', new Uint8Array());
		expect(path.dirname(r.path)).toBe(dir);
	});
});

describe('below / fileInside', () => {
	test('a sibling with the same start is not inside', () => {
		expect([
			below('/x/Files2/a', '/x/Files'),
			below('/x/Files/a', '/x/Files'),
			below('/x/Files', '/x/Files')
		]).toEqual([false, true, false]);
	});
	test('only an existing file below the folder, after resolving .. and links', async () => {
		const dir = path.join(root, 'saved');
		fs.mkdirSync(dir);
		const ok = path.join(dir, 'r.html');
		fs.writeFileSync(ok, 'x');
		const outside = path.join(root, 'secret.txt');
		fs.writeFileSync(outside, 'x');
		fs.symlinkSync(outside, path.join(dir, 'link.txt'));
		expect(await fileInside(ok, dir)).toBe(true);
		expect(await fileInside(path.join(dir, '..', 'secret.txt'), dir)).toBe(false);
		expect(await fileInside(path.join(dir, 'link.txt'), dir)).toBe(false);
		expect(await fileInside(path.join(dir, 'missing.html'), dir)).toBe(false);
		expect(await fileInside(dir, dir)).toBe(false);
		expect(await fileInside('r.html', dir)).toBe(false);
	});
});
