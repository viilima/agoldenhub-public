import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, expect, test, vi } from 'vitest';

vi.mock('electron', () => ({ net: {}, protocol: {} }));
const { isPageHost, servedFile } = await import('../../src/core/serve.js');

// the served folder inside a folder of the test's own, next to a file it must never answer
const outer = fs.mkdtempSync(path.join(os.tmpdir(), 'agkit-serve-'));
const root = path.join(outer, 'page');
fs.mkdirSync(root);
fs.writeFileSync(path.join(root, 'index.html'), '<p>page');
fs.mkdirSync(path.join(root, '_app'));
fs.writeFileSync(path.join(root, '_app', 'version.json'), '{}');
fs.writeFileSync(path.join(path.dirname(root), 'secret.txt'), 'no');
afterAll(() => {
	fs.rmSync(outer, { recursive: true, force: true });
});
const HOST = 'localhost:47813';

test('the page and its own files are answered', () => {
	expect(servedFile(root, 'http://localhost:47813/', HOST)).toBe(path.join(root, 'index.html'));
	expect(servedFile(root, 'http://localhost:47813/?x#y', HOST)).toBe(path.join(root, 'index.html'));
	expect(servedFile(root, 'http://localhost:47813/_app/version.json', HOST)).toBe(
		path.join(root, '_app', 'version.json')
	);
});

test('nothing outside the page folder, on another host, or missing', () => {
	for (const url of [
		'http://localhost:47813/../secret.txt',
		'http://localhost:47813/%2e%2e/secret.txt',
		'http://localhost:47813/..%2fsecret.txt',
		'http://localhost:47813/_app',
		'http://localhost:47813/missing.js',
		'http://localhost:47814/',
		'https://localhost:47813/',
		'http://localhost:47813/%E0%A4%A'
	])
		expect(servedFile(root, url, HOST), url).toBeNull();
});

test('only localhost or 127.0.0.1 with a port can be the page address', () => {
	expect(isPageHost('localhost:47813')).toBe(true);
	expect(isPageHost('127.0.0.1:8080')).toBe(true);
	for (const h of [
		'localhost',
		'example.com:80',
		'localhost:47813/x',
		' localhost:1',
		'localhost:123456',
		'localhost:99999',
		'localhost:0'
	])
		expect(isPageHost(h), h).toBe(false);
});
