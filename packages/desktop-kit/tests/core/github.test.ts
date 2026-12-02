import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, test, vi } from 'vitest';
import {
	asRelease,
	failMessage,
	githubHeaders,
	isAsset,
	latestRelease,
	releaseFile
} from '../../src/core/github.js';

describe('asRelease', () => {
	test('keeps the tag and the assets of the right shape, skips the others', () => {
		const rel = asRelease({
			tag_name: 'v1.2',
			assets: [
				{ name: 'a.exe', url: 'https://x/a', size: 3, digest: 'sha256:ab' },
				{ name: 'b.exe', url: 'https://x/b', size: '3' },
				'junk'
			]
		});
		expect(rel).toEqual({
			tag_name: 'v1.2',
			assets: [{ name: 'a.exe', url: 'https://x/a', size: 3, digest: 'sha256:ab' }]
		});
	});
	test('an answer that is not an object is refused; missing parts are empty', () => {
		expect(() => asRelease('nope')).toThrow(/not a release/);
		expect(asRelease({})).toEqual({ tag_name: '', assets: [] });
		expect(isAsset({ name: 'a', url: 'u', size: 1, digest: 7 })).toBe(false);
	});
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

describe('releaseFile', () => {
	const rel = {
		tag_name: 'v1.7.0',
		assets: [{ name: 'aGoldenX.exe', url: 'https://api/x', size: 9, digest: 'sha256:ABCD' }]
	};
	test('the named file: its URL, size and SHA-256 (lower case), the version without v', () => {
		expect(releaseFile(rel, 'aGoldenX.exe')).toEqual({
			version: '1.7.0',
			url: 'https://api/x',
			size: 9,
			sha: 'abcd'
		});
	});
	test('a release without that file: no URL', () => {
		expect(releaseFile(rel, 'aGoldenX.AppImage')).toMatchObject({
			version: '1.7.0',
			url: '',
			sha: ''
		});
	});
});

describe('latestRelease', () => {
	test("asks the repo's latest release with the headers given, and narrows the answer", async () => {
		const fetch = vi.fn<
			(url: string, init: { headers: Record<string, string> }) => Promise<Response>
		>(() => Promise.resolve(Response.json({ tag_name: 'v2', assets: [] })));
		vi.stubGlobal('fetch', fetch);
		const r = await latestRelease('Owner/repo', 'a.exe', { 'User-Agent': 'x' });
		expect(r).toEqual({ status: 200, file: { version: '2', url: '', size: 0, sha: '' } });
		expect(fetch.mock.calls[0]?.[0]).toBe(
			'https://api.github.com/repos/Owner/repo/releases/latest'
		);
		expect(fetch.mock.calls[0]?.[1].headers).toMatchObject({ 'User-Agent': 'x' });
		vi.unstubAllGlobals();
	});
	test('a refusal gives its status and no file', async () => {
		vi.stubGlobal('fetch', () => Promise.resolve(new Response('', { status: 404 })));
		expect(await latestRelease('o/r', 'a', {})).toEqual({ status: 404, file: null });
		vi.unstubAllGlobals();
	});
});

describe('githubHeaders', () => {
	test('the app in the User-Agent, the token from its file once, and the accept asked for', async () => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-gh-'));
		const file = path.join(dir, 'update-config.json');
		fs.writeFileSync(file, JSON.stringify({ token: 't0k' }));
		const where = vi.fn(() => file);
		const headers = githubHeaders('anApp-Linux', where);
		expect(await headers()).toEqual({
			Accept: 'application/vnd.github+json',
			Authorization: 'Bearer t0k',
			'User-Agent': 'anApp-Linux',
			'X-GitHub-Api-Version': '2022-11-28'
		});
		expect((await headers('application/octet-stream')).Accept).toBe('application/octet-stream');
		expect(where).toHaveBeenCalledTimes(1);
	});
	test('no token file: no Authorization', async () => {
		const headers = githubHeaders('anApp-Windows', () => '/nowhere/update-config.json');
		expect(await headers()).not.toHaveProperty('Authorization');
	});
});
