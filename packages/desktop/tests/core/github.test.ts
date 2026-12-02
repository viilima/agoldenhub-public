import fs from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const { tempDir, writeCatalog } = await import('../support/fixtures.js');
	const root = tempDir();
	writeCatalog(`${root}/page`);
	return { root };
});
/** what GitHub answers next, per repo: a list of answers (or errors) handed out in order */
const M = vi.hoisted(() => ({
	answers: new Map<string, (Response | Error)[]>(),
	asked: [] as { url: string; headers: Record<string, string> }[]
}));
vi.mock('electron', async () => {
	const stub = (await import('../support/fixtures.js')).electronStub(root);
	return {
		...stub,
		net: {
			fetch: (url: string, init: { headers: Record<string, string> }) => {
				M.asked.push({ url, headers: init.headers });
				const repo = /repos\/[^/]+\/([^/]+)\//.exec(url)?.[1] ?? '';
				const next = M.answers.get(repo)?.shift();
				if (!next) return Promise.reject(new TypeError('offline'));
				return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
			}
		}
	};
});
vi.mock('../../src/base/index.js', async (load) => ({
	...(await load<typeof import('../../src/base/index.js')>()),
	UI_BUILD: `${root}/page`,
	LNX: false,
	sleep: () => Promise.resolve() // the retry's pause
}));

const { fetchLatest } = await import('../../src/core/github.js');
const { loadCatalog } = await import('../../src/core/catalog.js');
const { D } = await import('../../src/core/settings.js');

const release = (version: string, asset = 'aGoldenTimer.exe', etag = '"e1"'): Response =>
	new Response(
		JSON.stringify({
			tag_name: `v${version}`,
			assets: [
				{ name: asset, url: `https://api/${asset}`, size: 5, digest: 'sha256:ABC' },
				{ name: 'odd', url: 7 }
			]
		}),
		{ status: 200, headers: { etag } }
	);

beforeAll(async () => {
	await loadCatalog();
});
beforeEach(() => {
	M.answers.clear();
	M.asked.length = 0;
	D.latest = {};
});
afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});

describe('fetchLatest', () => {
	test("keeps the newest version, this computer's file, its SHA-256 and the ETag", async () => {
		M.answers.set('timer-public', [release('1.2.0')]);
		await fetchLatest();
		expect(D.latest['timer']).toMatchObject({
			version: '1.2.0',
			url: 'https://api/aGoldenTimer.exe',
			size: 5,
			sha: 'abc',
			etag: '"e1"',
			asset: 'aGoldenTimer.exe'
		});
		expect(D.latest['timer']?.error).toBeUndefined();
		// an app that updates itself is never asked
		expect(M.asked.some((a) => a.url.includes('selfy-public'))).toBe(false);
	});
	test('asks with If-None-Match next time, and a 304 keeps what it had (error cleared)', async () => {
		M.answers.set('timer-public', [release('1.2.0')]);
		await fetchLatest();
		D.latest['timer'] = { ...D.latest['timer'], error: 'old' };
		M.answers.set('timer-public', [new Response(null, { status: 304 })]);
		await fetchLatest();
		const asked = M.asked.filter((a) => a.url.includes('timer-public')).at(-1);
		expect(asked?.headers['If-None-Match']).toBe('"e1"');
		expect(D.latest['timer']).toMatchObject({ version: '1.2.0', sha: 'abc' });
		expect(D.latest['timer']).not.toHaveProperty('error');
	});
	test('a 5xx is asked once more before giving up', async () => {
		M.answers.set('timer-public', [new Response('', { status: 502 }), release('1.3.0')]);
		await fetchLatest();
		expect(D.latest['timer']?.version).toBe('1.3.0');
	});
	test('no answer twice: "Couldn\'t reach GitHub.", the last good answer kept', async () => {
		D.latest['timer'] = { version: '1.0.0' };
		await fetchLatest();
		expect(D.latest['timer']).toMatchObject({ version: '1.0.0', error: "Couldn't reach GitHub." });
	});
	test('a used-up limit is told as such', async () => {
		M.answers.set('timer-public', [
			new Response('', { status: 403, headers: { 'x-ratelimit-remaining': '0' } })
		]);
		await fetchLatest();
		expect(D.latest['timer']?.error).toMatch(/hourly limit/);
	});
});
