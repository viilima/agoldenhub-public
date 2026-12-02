import type { DesktopHost } from '@agoldenhub/page';
import { isRecord } from '@agoldenhub/types';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

// agn.s and the key are read once per module: each test loads fresh ones
const load = async () => {
	const key = await import('#lib/components/speakers/key.js');
	const { flush } = await import('#lib/state/stored.js');
	return { ...key, flush };
};
const saved = (): Record<string, unknown> => {
	const value: unknown = JSON.parse(localStorage.getItem('agn.s') ?? '{}');
	return isRecord(value) ? value : {};
};
/** the desktop app, with the vault holding `kept` */
const desktop = (kept: string) => {
	const host = vi.fn<DesktopHost['call']>((name) =>
		Promise.resolve(name === 'vaultGet' ? { value: kept } : { safe: true })
	);
	window.HUBW = { call: host };
	return host;
};
const vaultSets = (host: ReturnType<typeof desktop>) =>
	host.mock.calls.filter(([name]) => name === 'vaultSet');

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});
afterEach(() => {
	delete window.HUBW;
	delete window.HUBA;
});

test('without a host, the key is read from spkKey in agn.s', async () => {
	localStorage.setItem('agn.s', JSON.stringify({ spkKey: ' sk-plain ' }));
	const { keyStore } = await load();
	expect(await keyStore.load()).toBe('sk-plain');
});

test('without a host, a saved key goes into agn.s as spkKey', async () => {
	const { keyStore, flush } = await load();
	await keyStore.save('sk-new');
	flush();
	expect(saved().spkKey).toBe('sk-new');
});

test('without a host, saving no key takes spkKey out of agn.s', async () => {
	localStorage.setItem('agn.s', JSON.stringify({ spkKey: 'sk-plain', vol: 20 }));
	const { keyStore, flush } = await load();
	await keyStore.save('');
	flush();
	expect(saved()).toEqual({ vol: 20 });
});

test('with a host, the key comes from the vault, under the released app’s name', async () => {
	const host = desktop('sk-vault');
	const { keyStore } = await load();
	expect(await keyStore.load()).toBe('sk-vault');
	expect(host).toHaveBeenCalledWith('vaultGet', { key: 'agn.spkKey' });
});

test('with a host, a plain-text key in agn.s is handed to the vault and taken out of agn.s', async () => {
	localStorage.setItem('agn.s', JSON.stringify({ spkKey: 'sk-plain', vol: 20 }));
	const host = desktop('');
	const { keyStore, flush } = await load();
	expect(await keyStore.load()).toBe('sk-plain');
	flush();
	expect(vaultSets(host)).toEqual([['vaultSet', { key: 'agn.spkKey', value: 'sk-plain' }]]);
	expect(saved()).toEqual({ vol: 20 });
});

test('the plain-text key is handed over once', async () => {
	localStorage.setItem('agn.s', JSON.stringify({ spkKey: 'sk-plain' }));
	const host = desktop('');
	const { keyStore } = await load();
	await keyStore.load();
	await keyStore.load();
	expect(vaultSets(host)).toHaveLength(1);
});

test('a key already in the vault wins over a plain-text one, which is still taken out of agn.s', async () => {
	localStorage.setItem('agn.s', JSON.stringify({ spkKey: 'sk-plain' }));
	const host = desktop('sk-vault');
	const { keyStore, flush } = await load();
	expect(await keyStore.load()).toBe('sk-vault');
	flush();
	expect(vaultSets(host)).toEqual([]);
	expect(saved().spkKey).toBeUndefined();
});

test('with a host, saving the key hands it to the vault and leaves agn.s alone', async () => {
	const host = desktop('');
	const { keyStore, flush } = await load();
	await keyStore.save('sk-new');
	flush();
	expect(vaultSets(host)).toEqual([['vaultSet', { key: 'agn.spkKey', value: 'sk-new' }]]);
	expect(saved().spkKey).toBeUndefined();
});

test('claudeKey is one key, filled from the vault once it answers', async () => {
	desktop('sk-vault');
	const { claudeKey } = await load();
	const key = claudeKey();
	expect(claudeKey()).toBe(key);
	await vi.waitFor(() => {
		expect(key.isLoaded).toBe(true);
	});
	expect(key.value).toBe('sk-vault');
});

test('typing a key in saves it through the vault', async () => {
	const host = desktop('');
	const { claudeKey } = await load();
	await claudeKey().save(' sk-typed ');
	await vi.waitFor(() => {
		expect(vaultSets(host)).toEqual([['vaultSet', { key: 'agn.spkKey', value: 'sk-typed' }]]);
	});
});

test('a plain-text key the host can’t take now stays usable, and stays in agn.s for next time', async () => {
	localStorage.setItem('agn.s', JSON.stringify({ spkKey: 'sk-plain' }));
	window.HUBW = {
		call: (name) =>
			name === 'vaultSet' ? Promise.reject(new Error('write')) : Promise.resolve({ value: '' })
	};
	const { keyStore, flush } = await load();
	expect(await keyStore.load()).toBe('sk-plain');
	flush();
	expect(saved().spkKey).toBe('sk-plain');
});
