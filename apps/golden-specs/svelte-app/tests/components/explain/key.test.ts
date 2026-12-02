import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { keyStore } from '#lib/components/explain/key.js';

beforeEach(() => {
	localStorage.clear();
});
afterEach(() => {
	delete window.HUBW;
});

/** a desktop host whose vault holds `kept` */
function host(kept: string) {
	const call = vi.fn((name: string) =>
		Promise.resolve(name === 'vaultGet' ? { value: kept } : { safe: true })
	);
	window.HUBW = { call };
	return call;
}

test("the released page's plain key (raw localStorage agc.key) is handed to the vault once and removed", async () => {
	localStorage.setItem('agc.key', 'sk-ant-old');
	const call = host('');
	expect(await keyStore.load()).toBe('sk-ant-old');
	expect(call).toHaveBeenCalledWith('vaultSet', { key: 'agc.key', value: 'sk-ant-old' });
	expect(localStorage.getItem('agc.key')).toBeNull();
	call.mockClear();
	expect(await keyStore.load()).toBe('');
	expect(call).not.toHaveBeenCalledWith('vaultSet', expect.anything());
});

test('a key the vault already has wins; the plain one is still taken out', async () => {
	localStorage.setItem('agc.key', 'sk-ant-old');
	const call = host('sk-ant-kept');
	expect(await keyStore.load()).toBe('sk-ant-kept');
	expect(call).not.toHaveBeenCalledWith('vaultSet', expect.anything());
	expect(localStorage.getItem('agc.key')).toBeNull();
});

test('without a host the key is the raw localStorage entry: read, written, removed', async () => {
	localStorage.setItem('agc.key', 'sk-ant-plain');
	expect(await keyStore.load()).toBe('sk-ant-plain');
	await keyStore.save('sk-ant-new');
	expect(localStorage.getItem('agc.key')).toBe('sk-ant-new');
	await keyStore.save('');
	expect(localStorage.getItem('agc.key')).toBeNull();
});
