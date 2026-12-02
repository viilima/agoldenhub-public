import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeEach, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	return { root: tempDir() };
});
/** a stand-in for the system's encryption: reversible, and never the plain text */
const S = vi.hoisted(() => ({
	available: true,
	backend: 'gnome_libsecret',
	/** Chromium's mark: v11 a real key, v10 its fixed fallback password */
	mark: 'v11',
	rotated: false,
	fetch: vi.fn<(url: string, init: RequestInit) => Promise<Response>>()
}));
vi.mock('electron', async () => {
	const stub = (await import('../support/fixtures.js')).electronStub(root);
	return {
		...stub,
		net: { fetch: S.fetch },
		safeStorage: {
			isAsyncEncryptionAvailable: () => Promise.resolve(S.available),
			getSelectedStorageBackend: () => S.backend,
			encryptStringAsync: (text: string) =>
				Promise.resolve(Buffer.from(`${S.mark}${Buffer.from(text).toString('base64')}`)),
			decryptStringAsync: (data: Buffer) => {
				const text = data.toString();
				if (!/^v1[01]/.test(text)) return Promise.reject(new Error('not ours'));
				return Promise.resolve({
					result: Buffer.from(text.slice(3), 'base64').toString(),
					shouldReEncrypt: S.rotated
				});
			}
		}
	};
});

const { askClaude, readClaudeKey, saveClaudeKey } = await import('../../src/core/secret.js');
const keyFile = path.join(root, 'userData', 'claude-key.bin');

beforeEach(async () => {
	Object.assign(S, { available: true, backend: 'gnome_libsecret', mark: 'v11', rotated: false });
	S.fetch.mockReset();
	await saveClaudeKey('');
});
afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});

test('a saved key is read back, and is not in the file as plain text', async () => {
	await saveClaudeKey('sk-ant-secret');
	expect(await readClaudeKey()).toBe('sk-ant-secret');
	expect(fs.readFileSync(keyFile, 'utf8')).not.toContain('sk-ant-secret');
});

test('saving nothing deletes the key', async () => {
	await saveClaudeKey('sk-ant-secret');
	await saveClaudeKey('');
	expect(fs.existsSync(keyFile)).toBe(false);
	expect(await readClaudeKey()).toBe('');
});

test.each([
	['no encryption at all', { available: false }],
	['Linux without a keyring (basic_text, fixed password)', { backend: 'basic_text', mark: 'v10' }]
])('%s: the key is refused, nothing is written', async (_name, setup) => {
	Object.assign(S, setup);
	await expect(saveClaudeKey('sk-ant-secret')).rejects.toThrow(/no keyring/);
	expect(fs.existsSync(keyFile)).toBe(false);
});

test('basic_text with a real key from the Secret portal (niri, Hyprland…): the key is kept', async () => {
	Object.assign(S, { backend: 'basic_text', mark: 'v11' });
	await saveClaudeKey('sk-ant-secret');
	expect(await readClaudeKey()).toBe('sk-ant-secret');
});

test('a file that no longer decrypts counts as no key', async () => {
	fs.mkdirSync(path.dirname(keyFile), { recursive: true });
	fs.writeFileSync(keyFile, 'garbage');
	expect(await readClaudeKey()).toBe('');
});

test('a rotated system key: the key is written again, and still read', async () => {
	await saveClaudeKey('sk-ant-secret');
	S.rotated = true;
	fs.writeFileSync(keyFile, `v11${Buffer.from('sk-ant-secret').toString('base64')}`);
	const before = fs.statSync(keyFile).mtimeMs;
	await new Promise((resolve) => setTimeout(resolve, 5));
	expect(await readClaudeKey()).toBe('sk-ant-secret');
	expect(fs.statSync(keyFile).mtimeMs).toBeGreaterThan(before);
});

test('askClaude: no key, no request', async () => {
	await expect(askClaude({ model: 'm' })).rejects.toThrow(/Add your Claude API key/);
	expect(S.fetch).not.toHaveBeenCalled();
});

test('askClaude sends the request with the key, and returns status and answer', async () => {
	await saveClaudeKey('sk-ant-secret');
	S.fetch.mockResolvedValueOnce(Response.json({ content: [] }, { status: 200 }));
	expect(await askClaude({ model: 'm', max_tokens: 5 })).toEqual({
		status: 200,
		answer: { content: [] }
	});
	const [url, init] = S.fetch.mock.calls[0] ?? [];
	expect(url).toBe('https://api.anthropic.com/v1/messages');
	expect(init?.method).toBe('POST');
	expect(JSON.parse(typeof init?.body === 'string' ? init.body : '')).toEqual({
		model: 'm',
		max_tokens: 5
	});
	expect(new Headers(init?.headers).get('x-api-key')).toBe('sk-ant-secret');
});

test('askClaude: no connection is a readable error', async () => {
	await saveClaudeKey('sk-ant-secret');
	S.fetch.mockRejectedValueOnce(new TypeError('net::ERR_INTERNET_DISCONNECTED'));
	await expect(askClaude({})).rejects.toThrow("Couldn't reach Claude");
});
