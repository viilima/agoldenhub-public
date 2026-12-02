import { describe, expect, test, vi } from 'vitest';
import { hostKeyStore, hostTransport } from '../src/claude-host.js';

/** a host whose vault holds `kept`; vaultSet answers safe, or fails when `failSet` */
function host(kept: string, failSet = false) {
	return vi.fn<(name: string, args?: Record<string, unknown>) => Promise<unknown>>((name) => {
		if (name === 'vaultGet') return Promise.resolve({ value: kept });
		if (name === 'vaultSet')
			return failSet ? Promise.reject(new Error('write')) : Promise.resolve({ safe: true });
		return Promise.resolve({});
	});
}

/** the plain-text place, starting with `value` */
function plainPlace(value = '') {
	const place = {
		value: value as string | undefined,
		read: () => place.value ?? '',
		write: vi.fn((v: string | undefined) => {
			place.value = v;
		})
	};
	return place;
}

const sets = (call: ReturnType<typeof host>) =>
	call.mock.calls.filter(([name]) => name === 'vaultSet').map(([, args]) => args);

describe('hostKeyStore', () => {
	test('with a host, the key comes from the vault under the given name', async () => {
		const call = host('sk-vault');
		const store = hostKeyStore({
			call,
			hasHost: () => true,
			vaultKey: 'agc.key',
			plain: plainPlace()
		});
		expect(await store.load()).toBe('sk-vault');
		expect(call).toHaveBeenCalledWith('vaultGet', { key: 'agc.key' });
	});

	test('a plain-text key is handed to the vault once and taken out of plain text', async () => {
		const call = host('');
		const plain = plainPlace(' sk-plain ');
		const store = hostKeyStore({ call, hasHost: () => true, vaultKey: 'k', plain });
		expect(await store.load()).toBe('sk-plain');
		expect(sets(call)).toEqual([{ key: 'k', value: 'sk-plain' }]);
		expect(plain.value).toBeUndefined();
	});

	test('when the vault refuses it, the plain-text key stays to be tried again', async () => {
		const plain = plainPlace('sk-plain');
		const store = hostKeyStore({ call: host('', true), hasHost: () => true, vaultKey: 'k', plain });
		expect(await store.load()).toBe('sk-plain');
		expect(plain.value).toBe('sk-plain');
	});

	test('a key already in the vault wins; the plain-text one is still removed', async () => {
		const call = host('sk-vault');
		const plain = plainPlace('sk-old');
		const store = hostKeyStore({ call, hasHost: () => true, vaultKey: 'k', plain });
		expect(await store.load()).toBe('sk-vault');
		expect(sets(call)).toEqual([]);
		expect(plain.value).toBeUndefined();
	});

	test('a vault that does not answer gives the plain-text key, which stays (never written over a kept one)', async () => {
		const call = vi.fn(() => Promise.reject(new Error('network')));
		const store = hostKeyStore({
			call,
			hasHost: () => true,
			vaultKey: 'k',
			plain: plainPlace('sk-p')
		});
		expect(await store.load()).toBe('sk-p');
		expect(call).not.toHaveBeenCalledWith('vaultSet', expect.anything());
	});

	test('with a host, saving goes to the vault; without one, to plain text ("" removes it)', async () => {
		const call = host('');
		const plain = plainPlace('');
		await hostKeyStore({ call, hasHost: () => true, vaultKey: 'k', plain }).save('sk-new');
		expect(sets(call)).toEqual([{ key: 'k', value: 'sk-new' }]);
		expect(plain.write).not.toHaveBeenCalled();
		const browser = hostKeyStore({ call, hasHost: () => false, vaultKey: 'k', plain });
		await browser.save('sk-b');
		expect(plain.value).toBe('sk-b');
		expect(await browser.load()).toBe('sk-b');
		await browser.save('');
		expect(plain.value).toBeUndefined();
	});
});

describe('hostTransport', () => {
	test('sends the request through httpPost and reads the body as JSON', async () => {
		const call = vi.fn(() => Promise.resolve({ status: 200, body: '{"content":[]}' }));
		const answer = await hostTransport(call)({
			url: 'https://api.anthropic.com/v1/messages',
			headers: { a: 'b' },
			body: '{}'
		});
		expect(call).toHaveBeenCalledWith('httpPost', {
			url: 'https://api.anthropic.com/v1/messages',
			headers: { a: 'b' },
			body: '{}'
		});
		expect(answer).toEqual({ status: 200, body: { content: [] } });
	});

	test('a body that is not JSON is null; an answer that is not a record is status 0', async () => {
		expect(
			await hostTransport(() => Promise.resolve({ status: 500, body: 'oops' }))({
				url: '',
				headers: {},
				body: ''
			})
		).toEqual({ status: 500, body: null });
		expect(
			await hostTransport(() => Promise.resolve('x'))({ url: '', headers: {}, body: '' })
		).toEqual({ status: 0, body: null });
	});

	test('a call that fails rejects (no connection)', async () => {
		await expect(
			hostTransport(() => Promise.reject(new Error('network')))({ url: '', headers: {}, body: '' })
		).rejects.toThrow('network');
	});
});
