import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	return { root: tempDir() };
});
/** a stand-in for the system's encryption: reversible, and visibly not plain text */
const M = vi.hoisted(() => ({ available: true, reEncrypt: false, backend: 'gnome_libsecret' }));
vi.mock('electron', () => ({
	app: { getPath: () => root },
	safeStorage: {
		isAsyncEncryptionAvailable: () => Promise.resolve(M.available),
		getSelectedStorageBackend: () => M.backend,
		encryptStringAsync: (s: string) => Promise.resolve(Buffer.from(`enc:${s}`)),
		decryptStringAsync: (b: Buffer) => {
			const text = b.toString();
			if (!text.startsWith('enc:')) return Promise.reject(new Error('not ours'));
			return Promise.resolve({ result: text.slice(4), shouldReEncrypt: M.reEncrypt });
		}
	}
}));

const file = path.join(root, 'vault.json');
const onDisk = (): unknown => JSON.parse(fs.readFileSync(file, 'utf8'));
const loadVault = async () => {
	vi.resetModules();
	return import('../../src/core/vault.js');
};

afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});
/** every vault.json* (the file, its .bak, set-aside .bad-* copies) once the last test's backup copy has landed */
const clearVault = async (): Promise<void> => {
	await new Promise((r) => setTimeout(r, 20));
	for (const f of fs.readdirSync(root))
		if (f.startsWith('vault.json')) fs.rmSync(path.join(root, f), { force: true });
};
beforeEach(async () => {
	await clearVault();
	M.available = true;
	M.reEncrypt = false;
	M.backend = 'gnome_libsecret';
});

describe('vault', () => {
	test('a secret is written encrypted, as base64 under its key, and read back', async () => {
		const v = await loadVault();
		expect(await v.vaultSet('agn.spkKey', 'sk-ant-1')).toBe(true);
		expect(onDisk()).toEqual({ 'agn.spkKey': Buffer.from('enc:sk-ant-1').toString('base64') });
		expect(await v.vaultGet('agn.spkKey')).toBe('sk-ant-1');
	});
	test('a vault.json an earlier version wrote is read', async () => {
		fs.writeFileSync(
			file,
			JSON.stringify({ 'agn.spkKey': Buffer.from('enc:old').toString('base64') })
		);
		const v = await loadVault();
		expect(await v.vaultGet('agn.spkKey')).toBe('old');
		expect(await v.vaultGet('other')).toBe('');
	});
	test("'' removes it", async () => {
		const v = await loadVault();
		await v.vaultSet('k', 'x');
		await v.vaultSet('k', '');
		expect(onDisk()).toEqual({});
		expect(await v.vaultGet('k')).toBe('');
	});
	test('without encryption it is kept for this run only, never written', async () => {
		M.available = false;
		const v = await loadVault();
		expect(await v.vaultSet('k', 'secret')).toBe(false);
		expect(await v.vaultGet('k')).toBe('secret');
		expect(fs.readFileSync(file, 'utf8')).not.toContain('secret');
	});
	test('a key the system rotated is kept again with the new one', async () => {
		fs.writeFileSync(file, JSON.stringify({ k: Buffer.from('enc:v').toString('base64') }));
		M.reEncrypt = true;
		const v = await loadVault();
		expect(await v.vaultGet('k')).toBe('v');
		expect(onDisk()).toEqual({ k: Buffer.from('enc:v').toString('base64') });
	});
	test('an unreadable entry or file reads as none', async () => {
		fs.writeFileSync(file, JSON.stringify({ k: 'garbage', n: 5 }));
		const v = await loadVault();
		expect(await v.vaultGet('k')).toBe('');
		expect(await v.vaultGet('n')).toBe('');
		await clearVault();
		fs.writeFileSync(file, 'not json');
		expect(await (await loadVault()).vaultGet('k')).toBe('');
	});
	test('a vault.json that is not JSON is set aside, never written over, and its last good copy is read', async () => {
		fs.writeFileSync(file, JSON.stringify({ k: Buffer.from('enc:v').toString('base64') }));
		await (await loadVault()).vaultGet('k'); // a good read keeps vault.json.bak
		await new Promise((r) => setTimeout(r, 20));
		fs.writeFileSync(file, '{"k": "cut off');
		const v = await loadVault();
		expect(await v.vaultGet('k')).toBe('v');
		const aside = fs.readdirSync(root).filter((f) => f.startsWith('vault.json.bad-'));
		expect(aside).toHaveLength(1);
		expect(fs.readFileSync(path.join(root, aside[0] ?? ''), 'utf8')).toBe('{"k": "cut off');
	});
	test('two writes at once both land, in order', async () => {
		const v = await loadVault();
		await Promise.all([v.vaultSet('a', '1'), v.vaultSet('b', '2')]);
		expect(Object.keys(onDisk() as object).sort()).toEqual(['a', 'b']);
	});
});

test('a Linux without a keyring (Electron’s basic_text) counts as no encryption: nothing is written', async () => {
	if (process.platform !== 'linux') return;
	M.backend = 'basic_text';
	const { canEncrypt, vaultGet, vaultSet } = await loadVault();
	expect(await canEncrypt()).toBe(false);
	expect(await vaultSet('k', 'sk-secret')).toBe(false);
	expect(fs.existsSync(file) ? onDisk() : {}).toEqual({});
	expect(await vaultGet('k')).toBe('sk-secret');
});
