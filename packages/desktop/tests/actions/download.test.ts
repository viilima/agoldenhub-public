import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	return { root: tempDir() };
});
const M = vi.hoisted(() => ({ pageRun: vi.fn(() => Promise.resolve()) }));
vi.mock('electron', async () => (await import('../support/fixtures.js')).electronStub(root));
vi.mock('../../src/core/index.js', async (load) => ({
	...(await load<typeof import('../../src/core/index.js')>()),
	pageRun: M.pageRun
}));

const { download, redirectTarget } = await import('../../src/actions/download.js');

const BODY = Buffer.alloc(200_000, 7);
let base = '';
const server = http.createServer((req, res) => {
	if (req.url === '/file') {
		res.writeHead(200, { 'content-length': String(BODY.length) });
		res.end(BODY);
	} else if (req.url === '/to-http') {
		res.writeHead(302, { location: 'http://example.invalid/x' });
		res.end();
	} else {
		res.writeHead(404);
		res.end();
	}
});
beforeAll(async () => {
	await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
	base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
	await new Promise((r) => server.close(r));
	fs.rmSync(root, { recursive: true, force: true });
});

describe('redirectTarget', () => {
	test('a relative or absolute https location is followed', () => {
		expect(redirectTarget('/a/b', 'https://api.github.com/x')).toBe('https://api.github.com/a/b');
		expect(redirectTarget('https://objects.example/f', 'https://api.github.com/x')).toBe(
			'https://objects.example/f'
		);
	});
	test('none, http or garbage is refused', () => {
		for (const loc of [null, '', 'http://x/y', 'file:///etc/passwd', 'javascript:1'])
			expect(() => redirectTarget(loc, 'https://api.github.com/x')).toThrow(/bad redirect/);
	});
});

describe('download', () => {
	test('writes the whole file, making its folder, and reports progress up to 100 %', async () => {
		const dest = path.join(root, 'a', 'b', 'file.bin');
		await download('timer', `${base}/file`, dest);
		expect(fs.readFileSync(dest).equals(BODY)).toBe(true);
		const calls = M.pageRun.mock.calls as unknown as [string][];
		expect(calls.at(-1)?.[0]).toContain('100');
	});
	test('a 404 rejects with its status', async () => {
		await expect(download('timer', `${base}/nothing`, path.join(root, 'x.bin'))).rejects.toThrow(
			'The download failed (404).'
		);
	});
	test('a redirect to plain http is refused', async () => {
		// the local server is http itself, so the https rule is what stops it
		await expect(download('timer', `${base}/to-http`, path.join(root, 'y.bin'))).rejects.toThrow(
			/bad redirect/
		);
	});
	test('a file that cannot be written rejects (no crash, no hang)', async () => {
		const dir = path.join(root, 'is-a-folder');
		fs.mkdirSync(dir, { recursive: true });
		await expect(download('timer', `${base}/file`, dir)).rejects.toThrow(/EISDIR/);
	});
});

describe('download redirect', () => {
	test('the hop after the first redirect may not redirect again', async () => {
		const spy = vi
			.spyOn(globalThis, 'fetch')
			.mockResolvedValueOnce(
				new Response(null, { status: 302, headers: { location: 'https://objects.example/f' } })
			)
			.mockRejectedValueOnce(new TypeError('fetch failed'));
		try {
			await expect(download('timer', `${base}/x`, path.join(root, 'r.bin'))).rejects.toThrow();
			expect(spy.mock.calls[1]?.[0]).toBe('https://objects.example/f');
			expect(spy.mock.calls[1]?.[1]).toMatchObject({ redirect: 'error' });
		} finally {
			spy.mockRestore();
		}
	});
});
