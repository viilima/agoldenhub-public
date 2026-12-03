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
/** the desktop app, which has a key kept (`has`) or not; it never answers with the key itself */
const desktop = (has: boolean) => {
	const host = vi.fn<DesktopHost['call']>((name, args) =>
		Promise.resolve(
			name === 'claudeKey'
				? { has: isRecord(args) && typeof args.key === 'string' ? !!args.key : has }
				: {}
		)
	);
	window.HUBW = { call: host };
	return host;
};
const keySaves = (host: ReturnType<typeof desktop>) =>
	host.mock.calls.filter(([name, args]) => name === 'claudeKey' && isRecord(args) && 'key' in args);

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
	const { plainStore } = await load();
	expect(plainStore.load()).toBe('sk-plain');
});

test('without a host, a saved key goes into agn.s as spkKey', async () => {
	const { plainStore, flush } = await load();
	await plainStore.save('sk-new');
	flush();
	expect(saved().spkKey).toBe('sk-new');
});

test('without a host, saving no key takes spkKey out of agn.s', async () => {
	localStorage.setItem('agn.s', JSON.stringify({ spkKey: 'sk-plain', vol: 20 }));
	const { plainStore, flush } = await load();
	await plainStore.save('');
	flush();
	expect(saved()).toEqual({ vol: 20 });
});

test('with a host, the page only learns whether there is a key, never the key', async () => {
	const host = desktop(true);
	const { claudeKey } = await load();
	const key = claudeKey();
	await vi.waitFor(() => {
		expect(key.isLoaded).toBe(true);
	});
	expect(key.has).toBe(true);
	expect(key.value).toBe('');
	expect(host).toHaveBeenCalledWith('claudeKey', {});
	expect(host.mock.calls.some(([name]) => name === 'vaultGet')).toBe(false);
});

test('with a host, a plain-text key in agn.s is handed over once and taken out of agn.s', async () => {
	localStorage.setItem('agn.s', JSON.stringify({ spkKey: 'sk-plain', vol: 20 }));
	const host = desktop(false);
	const { hostStore, flush } = await load();
	expect(await hostStore.has()).toBe(true);
	flush();
	expect(keySaves(host)).toEqual([['claudeKey', { key: 'sk-plain' }]]);
	expect(saved()).toEqual({ vol: 20 });
	await hostStore.has();
	expect(keySaves(host)).toHaveLength(1);
});

test('with a host, saving the key hands it over and leaves agn.s alone', async () => {
	const host = desktop(false);
	const { hostStore, flush } = await load();
	expect(await hostStore.save('sk-new')).toBe(true);
	flush();
	expect(keySaves(host)).toEqual([['claudeKey', { key: 'sk-new' }]]);
	expect(saved().spkKey).toBeUndefined();
});

test('typing a key in saves it through the host, trimmed', async () => {
	const host = desktop(false);
	const { claudeKey } = await load();
	await claudeKey().save(' sk-typed ');
	expect(keySaves(host)).toEqual([['claudeKey', { key: 'sk-typed' }]]);
	expect(claudeKey().has).toBe(true);
	expect(claudeKey().status).toBe('savedHidden');
});

test('a plain-text key the host can’t take now stays in agn.s for next time, and says so', async () => {
	localStorage.setItem('agn.s', JSON.stringify({ spkKey: 'sk-plain' }));
	window.HUBW = { call: () => Promise.resolve({ error: 'write' }) };
	const { claudeKey, flush } = await load();
	const key = claudeKey();
	await vi.waitFor(() => {
		expect(key.isLoaded).toBe(true);
	});
	expect(key.status).toBe('saveFailed');
	flush();
	expect(saved().spkKey).toBe('sk-plain');
});

test('claudeKey is one key', async () => {
	desktop(false);
	const { claudeKey } = await load();
	expect(claudeKey()).toBe(claudeKey());
});
