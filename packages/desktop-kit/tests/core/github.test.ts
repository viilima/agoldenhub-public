import { describe, expect, test } from 'vitest';
import { asRelease, failMessage, isAsset } from '../../src/core/github.js';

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
