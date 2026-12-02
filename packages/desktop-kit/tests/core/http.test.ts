import { afterEach, describe, expect, test, vi } from 'vitest';
import { allowedUrl, headersOf, post } from '../../src/core/http.js';

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('allowedUrl', () => {
	test.each(['https://api.anthropic.com/v1/messages', 'https://api.anthropic.com/@x'])(
		'%s may be asked',
		(u) => {
			expect(allowedUrl(u)).toBe(true);
		}
	);
	test.each([
		'http://api.anthropic.com/v1/messages',
		'https://api.anthropic.com.evil.com/v1',
		'https://evil.com/https://api.anthropic.com/',
		'https://api.anthropic.com:444/v1',
		'https://user@api.anthropic.com/v1',
		'https://api.anthropic.com',
		''
	])('%s is refused', (u) => {
		expect(allowedUrl(u)).toBe(false);
	});
});

describe('headersOf', () => {
	test('only string values', () => {
		expect(headersOf({ a: '1', b: 2, c: null })).toEqual({ a: '1' });
		expect(headersOf('x')).toEqual({});
	});
});

describe('post', () => {
	test('sends it, without following redirects, and answers status and text', async () => {
		const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() =>
			Promise.resolve(new Response('{"ok":1}', { status: 201 }))
		);
		vi.stubGlobal('fetch', fetch);
		expect(await post('https://api.anthropic.com/v1/messages', { k: 'v' }, 'B')).toEqual({
			status: 201,
			body: '{"ok":1}'
		});
		expect(fetch.mock.calls[0]?.[1]).toMatchObject({
			method: 'POST',
			headers: { k: 'v' },
			body: 'B',
			redirect: 'manual'
		});
	});
	test('another address is never asked', async () => {
		const fetch = vi.fn();
		vi.stubGlobal('fetch', fetch);
		expect(await post('https://example.com/', {}, '')).toEqual({ error: 'not-allowed' });
		expect(fetch).not.toHaveBeenCalled();
	});
	test('no answer: network', async () => {
		vi.stubGlobal('fetch', () => Promise.reject(new TypeError('fetch failed')));
		expect(await post('https://api.anthropic.com/v1/messages', {}, '')).toEqual({
			error: 'network'
		});
	});
});
