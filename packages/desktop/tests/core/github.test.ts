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

const { failMessage, fetchLatest } = await import('../../src/core/github.js');
const { loadCatalog } = await import('../../src/core/catalog.js');
const { D } = await import('../../src/core/settings.js');
const { state } = await import('../../src/base/index.js');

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
	state.token = '';
});
const json = (body: unknown): Response => new Response(JSON.stringify(body), { status: 200 });
/** the request headers of the last time `repo` was asked */
const lastAsk = (repo: string) => M.asked.filter((a) => a.url.includes(repo)).at(-1)?.headers;
afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});

describe('failMessage', () => {
	test('a used-up hourly limit says so (with when), not "no releases"', () => {
		const reset = String(Math.floor(Date.now() / 1000) + 600);
		const r = new Response('', {
			status: 403,
			headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': reset }
		});
		expect(failMessage(r)).toMatch(/hourly limit is used up: try again in 1\d min/);
		expect(
			failMessage(new Response('', { status: 429, headers: { 'x-ratelimit-remaining': '0' } }))
		).toBe("GitHub's hourly limit is used up: try again later.");
	});
	test('403 / 404 without the limit: no releases; anything else: the status', () => {
		expect(failMessage(new Response('', { status: 404 }))).toBe(
			"GitHub couldn't find this app's releases."
		);
		expect(failMessage(new Response('', { status: 403 }))).toBe(
			"GitHub couldn't find this app's releases."
		);
		expect(failMessage(new Response('', { status: 418 }))).toBe('GitHub answered 418');
	});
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

describe('fetchLatest: what GitHub answers is not trusted', () => {
	test('an answer that is not an object keeps the last good one, with an error', async () => {
		D.latest['timer'] = { version: '1.0.0', url: 'https://api/old' };
		M.answers.set('timer-public', [json(['not', 'a', 'release'])]);
		await fetchLatest();
		expect(D.latest['timer']).toMatchObject({
			version: '1.0.0',
			url: 'https://api/old',
			error: 'GitHub gave an answer that is not a release.'
		});
	});
	test('an answer that is not JSON is an error too, never a crash', async () => {
		M.answers.set('timer-public', [new Response('<html>', { status: 200 })]);
		await fetchLatest();
		expect(D.latest['timer']?.error).toEqual(expect.any(String));
		expect(D.latest['timer']?.version).toBeUndefined();
	});
	test('no file for this computer (or one of another shape): the version is kept, with no URL to install', async () => {
		M.answers.set('timer-public', [
			json({
				tag_name: 'v2.0.0',
				assets: [
					{ name: 'aGoldenTimer.exe', url: 'https://api/x', size: '5' }, // size is not a number
					{ name: 'other.exe', url: 'https://api/y', size: 5 }
				]
			})
		]);
		await fetchLatest();
		expect(D.latest['timer']).toMatchObject({ version: '2.0.0', url: '', size: 0, sha: '' });
	});
	test('a file without a digest has no SHA-256 (the install decides what that means)', async () => {
		M.answers.set('timer-public', [
			json({
				tag_name: '2.0.0',
				assets: [{ name: 'aGoldenTimer.exe', url: 'https://api/x', size: 5 }]
			})
		]);
		await fetchLatest();
		expect(D.latest['timer']).toMatchObject({ version: '2.0.0', url: 'https://api/x', sha: '' });
	});
	test('a missing tag or asset list is an empty version, not a crash', async () => {
		M.answers.set('timer-public', [json({ tag_name: 7, assets: 'many' })]);
		await fetchLatest();
		expect(D.latest['timer']).toMatchObject({ version: '', url: '' });
		expect(D.latest['timer']?.error).toBeUndefined();
	});
	test('401 (a bad token) reads as no releases, not as the raw status', async () => {
		M.answers.set('timer-public', [new Response('', { status: 401 })]);
		await fetchLatest();
		expect(D.latest['timer']?.error).toBe("GitHub couldn't find this app's releases.");
	});
});

describe('fetchLatest: asking', () => {
	test('the token from update-config.json is sent only when there is one', async () => {
		await fetchLatest();
		expect(lastAsk('timer-public')).not.toHaveProperty('Authorization');
		state.token = 'tok';
		await fetchLatest();
		expect(lastAsk('timer-public')?.['Authorization']).toBe('Bearer tok');
	});
	test("an answer kept for another file name is not reused: it's asked for in full", async () => {
		D.latest['timer'] = {
			version: '1.2.0',
			url: 'https://api/x',
			sha: 'abc',
			etag: '"e1"',
			asset: 'aGoldenTimer-old.exe'
		};
		await fetchLatest();
		expect(lastAsk('timer-public')).not.toHaveProperty('If-None-Match');
	});
	test('an answer from before SHA-256s were kept is not reused either', async () => {
		D.latest['timer'] = {
			version: '1.2.0',
			url: 'https://api/x',
			etag: '"e1"',
			asset: 'aGoldenTimer.exe'
		};
		await fetchLatest();
		expect(lastAsk('timer-public')).not.toHaveProperty('If-None-Match');
	});
	test('two checks at once share one round of questions', async () => {
		M.answers.set('timer-public', [release('1.2.0')]);
		const a = fetchLatest(),
			b = fetchLatest();
		expect(b).toBe(a);
		await a;
		expect(M.asked.filter((x) => x.url.includes('timer-public'))).toHaveLength(1);
	});
	test('a check notes when it was made', async () => {
		D.checkedAt = 0;
		const before = Date.now();
		await fetchLatest();
		expect(D.checkedAt).toBeGreaterThanOrEqual(before);
	});
});
