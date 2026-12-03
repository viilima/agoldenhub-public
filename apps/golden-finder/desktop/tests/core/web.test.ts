// grab against a stubbed global fetch (the one the main process uses: Node's)
import { afterEach, describe, expect, test, vi } from 'vitest';
import { grab, MAX_BYTES, UA, within } from '../../src/core/web.js';
import { answer, bytesOf, redirect } from '../support/fixtures.js';
// names resolve to public addresses, except rebind.* (a public name pointing at the home network)
vi.mock('../../src/core/resolve.js', () => ({
	resolvesPublic: (host: string) => Promise.resolve(!host.startsWith('rebind.'))
}));

type Fetch = (url: string, init: RequestInit) => Promise<Response>;
/** stubs fetch with answers by address */
function web(byUrl: Record<string, () => Response>): ReturnType<typeof vi.fn<Fetch>> {
	const f = vi.fn<Fetch>((url) => {
		const make = byUrl[url];
		return make ? Promise.resolve(make()) : Promise.reject(new TypeError('fetch failed'));
	});
	vi.stubGlobal('fetch', f);
	return f;
}

afterEach(() => {
	vi.unstubAllGlobals();
});

const PIC = 'https://img.example.com/a.jpg';

describe('within', () => {
	test('a positive number up to the cap, otherwise the default', () => {
		expect(within(10, 5, 100)).toBe(10);
		expect(within(1000, 5, 100)).toBe(100);
		expect(within(-1, 5, 100)).toBe(5);
		expect(within(0, 5, 100)).toBe(5);
		expect(within(Number.NaN, 5, 100)).toBe(5);
		expect(within(undefined, 5, 100)).toBe(5);
	});
});

describe('grab', () => {
	test('ok: status, type without parameters, address, bytes', async () => {
		const f = web({
			[PIC]: () =>
				answer(200, { 'content-type': 'Image/JPEG; charset=x' }, [bytesOf(3, 1), bytesOf(2, 2)])
		});
		expect(await grab(PIC, { referer: 'https://example.com/page' })).toEqual({
			ok: true,
			status: 200,
			type: 'image/jpeg',
			url: PIC,
			bytes: new Uint8Array([1, 1, 1, 2, 2])
		});
		const init = f.mock.calls[0]?.[1];
		expect(init).toMatchObject({
			redirect: 'manual',
			credentials: 'omit',
			headers: { 'User-Agent': UA, Referer: 'https://example.com/page' }
		});
	});

	test('a private referer is not sent', async () => {
		const f = web({ [PIC]: () => answer(200) });
		await grab(PIC, { referer: 'http://192.168.1.1/', accept: 'text/html' });
		expect(f.mock.calls[0]?.[1].headers).not.toHaveProperty('Referer');
		expect(f.mock.calls[0]?.[1].headers).toMatchObject({ Accept: 'text/html' });
	});

	test('a status that is not ok: status, type and address, no bytes', async () => {
		web({ [PIC]: () => answer(404, { 'content-type': 'text/html' }) });
		expect(await grab(PIC)).toEqual({ ok: false, status: 404, type: 'text/html', url: PIC });
	});

	test('too big by content-length: refused before reading', async () => {
		web({ [PIC]: () => answer(200, { 'content-length': '11' }, [bytesOf(11)]) });
		expect(await grab(PIC, { max: 10 })).toMatchObject({
			ok: false,
			error: 'too-big',
			status: 200
		});
	});

	test('too big while reading (no content-length)', async () => {
		web({ [PIC]: () => answer(200, {}, [bytesOf(6), bytesOf(6)]) });
		expect(await grab(PIC, { max: 10 })).toMatchObject({ ok: false, error: 'too-big' });
	});

	test('cut: exactly the first max bytes', async () => {
		web({ [PIC]: () => answer(200, { 'content-length': '12' }, [bytesOf(6, 1), bytesOf(6, 2)]) });
		const got = await grab(PIC, { max: 8, cut: true });
		expect(got).toMatchObject({ ok: true });
		expect(got.ok && Array.from(got.bytes)).toEqual([1, 1, 1, 1, 1, 1, 2, 2]);
	});

	test('max is never more than 80 MB', async () => {
		web({ [PIC]: () => answer(200, { 'content-length': String(MAX_BYTES + 1) }) });
		expect(await grab(PIC, { max: 1e12 })).toMatchObject({ error: 'too-big' });
	});

	test('no answer in time: timeout', async () => {
		vi.stubGlobal(
			'fetch',
			(_url: string, init: RequestInit) =>
				new Promise((_resolve, reject) => {
					init.signal?.addEventListener('abort', () => {
						reject(new DOMException('aborted', 'AbortError'));
					});
				})
		);
		expect(await grab(PIC, { timeout: 20 })).toEqual({ ok: false, error: 'timeout' });
	});

	test('the network fails: network', async () => {
		web({});
		expect(await grab(PIC)).toEqual({ ok: false, error: 'network' });
	});

	test('a redirect is followed and its address answered', async () => {
		const to = 'https://cdn.example.com/b.jpg';
		web({
			[PIC]: () => redirect('//cdn.example.com/b.jpg'),
			[to]: () => answer(200, {}, [bytesOf(1)])
		});
		expect(await grab(PIC)).toMatchObject({ ok: true, url: to });
	});

	test('a redirect to a private address: bad-url, never asked', async () => {
		const f = web({ [PIC]: () => redirect('http://192.168.1.1/admin') });
		expect(await grab(PIC)).toEqual({ ok: false, error: 'bad-url' });
		expect(f).toHaveBeenCalledTimes(1);
	});

	test('endless redirects: network', async () => {
		web({ [PIC]: () => redirect(PIC) });
		expect(await grab(PIC)).toEqual({ ok: false, error: 'network' });
	});

	test('a private address is never asked', async () => {
		const f = web({});
		expect(await grab('http://localhost:3000/x')).toEqual({ ok: false, error: 'bad-url' });
		expect(f).not.toHaveBeenCalled();
	});
});

describe('names that resolve to the home network', () => {
	test('refused before anything is asked', async () => {
		const f = web({});
		expect(await grab('https://rebind.example.com/a.jpg')).toEqual({ ok: false, error: 'bad-url' });
		expect(f).not.toHaveBeenCalled();
	});
	test('a redirect to such a name: refused', async () => {
		web({ [PIC]: () => redirect('https://rebind.example.com/b.jpg') });
		expect(await grab(PIC)).toMatchObject({ ok: false, error: 'bad-url' });
	});
});
