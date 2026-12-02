import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	return { root: tempDir() };
});
const M = vi.hoisted(() => ({
	pageRun: vi.fn<(js: string) => Promise<void>>(() => Promise.resolve())
}));
vi.mock('electron', async () => (await import('../support/fixtures.js')).electronStub(root));
vi.mock('../../src/core/index.js', async (load) => ({
	...(await load<typeof import('../../src/core/index.js')>()),
	pageRun: M.pageRun
}));

const { download, redirectTarget } = await import('../../src/actions/download.js');
const { state } = await import('../../src/base/index.js');

const BODY = Buffer.alloc(200_000, 7);
let base = '';
const server = http.createServer((req, res) => {
	if (req.url === '/file') {
		res.writeHead(200, { 'content-length': String(BODY.length) });
		res.end(BODY);
	} else if (req.url === '/stall') {
		// a tenth of the file, then nothing more
		res.writeHead(200, { 'content-length': '1000' });
		res.write(Buffer.alloc(100));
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
	server.closeAllConnections();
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
		const told = M.pageRun.mock.calls.map((c) => c[0]);
		expect(told.at(-1)).toBe(
			'window.hubProgress&&window.hubProgress("timer",100,"Downloading… 100%")'
		);
		// each whole percent once, never backwards
		const pcts = told.map((js) => Number(/,(\d+),/.exec(js)?.[1]));
		expect(pcts).toEqual([...new Set(pcts)].sort((a, b) => a - b));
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

describe('download: the token and redirects', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		state.token = '';
	});
	test("the token goes to GitHub's API only, never on to the host it redirects to", async () => {
		state.token = 'secret';
		const fetchStub = vi
			.fn<(url: string, init: RequestInit) => Promise<Response>>()
			.mockResolvedValueOnce(
				new Response(null, {
					status: 302,
					headers: { location: 'https://objects.example/f?sig=1' }
				})
			)
			.mockResolvedValueOnce(new Response('file'));
		vi.stubGlobal('fetch', fetchStub);
		const dest = path.join(root, 'redirected.bin');
		await download('timer', 'https://api.github.com/repos/o/r/releases/assets/1', dest);
		const [first, second] = fetchStub.mock.calls;
		expect(first?.[1]).toMatchObject({
			redirect: 'manual',
			headers: { Authorization: 'Bearer secret', Accept: 'application/octet-stream' }
		});
		expect(second?.[0]).toBe('https://objects.example/f?sig=1');
		expect(JSON.stringify(second?.[1])).not.toContain('secret');
		expect(fs.readFileSync(dest, 'utf8')).toBe('file');
	});
	test('an answer without a body is refused', async () => {
		vi.stubGlobal('fetch', () => Promise.resolve(new Response(null, { status: 200 })));
		await expect(download('timer', 'https://x/f', path.join(root, 'empty.bin'))).rejects.toThrow(
			'The download failed (no data).'
		);
	});
});

describe('download: a connection that stops sending', () => {
	afterEach(() => {
		vi.useRealTimers();
	});
	test('ends the download after 30 s without data, and not before', async () => {
		M.pageRun.mockClear();
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
		let settled = false;
		const got = download('timer', `${base}/stall`, path.join(root, 'stalled.bin')).finally(() => {
			settled = true;
		});
		got.catch(() => {}); // looked at below
		// the tenth that did arrive has been counted: the 30 s count starts from it
		// (looked for between I/O turns: vi.waitFor would move the fake clock on)
		const counted = (): boolean => M.pageRun.mock.calls.some((c) => c[0].includes('"timer",10,'));
		while (!counted()) await new Promise((r) => setImmediate(r));
		await vi.advanceTimersByTimeAsync(29_999);
		expect(settled).toBe(false);
		await vi.advanceTimersByTimeAsync(1);
		await expect(got).rejects.toThrow(
			'The download stopped (no answer for 30 seconds). Check the connection and try again.'
		);
	});
});
