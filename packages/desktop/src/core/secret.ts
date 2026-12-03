// The user's own Claude API key, kept by the main process and encrypted by the system (safeStorage: DPAPI on Windows,
// the keyring on Linux). The page never reads it back: it asks the `claude` call to send a request with it.
import fs from 'node:fs/promises';
import path from 'node:path';
import { app, net, safeStorage } from 'electron';
import { writeFileAtomic } from '../base/index.js';

const keyFile = (): string => path.join(app.getPath('userData'), 'claude-key.bin');
const MESSAGES_URL = 'https://api.anthropic.com/v1/messages';

/** Chromium's mark on text encrypted with its fixed fallback password (a real key from a keyring or the Secret portal
 * is "v11"); a key under it protects nothing */
const FIXED_PASSWORD = 'v10';

/**
 * Linux without a keyring: safeStorage falls back to a fixed password. getSelectedStorageBackend() alone can't tell:
 * on a desktop Electron doesn't recognise (niri, Hyprland…) it says basic_text while the async API still gets a real
 * key through the Secret portal. So a basic_text answer is checked on what the async API really produces.
 */
async function canProtect(): Promise<boolean> {
	if (!(await safeStorage.isAsyncEncryptionAvailable())) return false;
	if (process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text')
		return true;
	const probe = await safeStorage.encryptStringAsync('probe');
	return probe.subarray(0, 3).toString('latin1') !== FIXED_PASSWORD;
}

/** Keeps the key, encrypted (empty: deletes it). Throws when this system has nothing to protect it with. */
export async function saveClaudeKey(key: string): Promise<void> {
	if (!key) {
		await fs.rm(keyFile(), { force: true });
		return;
	}
	if (!(await canProtect()))
		throw new Error(
			"This system has no keyring to protect the key with, so it isn't kept. Set up one (GNOME Keyring or KWallet) and try again."
		);
	// whole or not at all, on the disk before it counts: a cut-off key file would read as no key
	await writeFileAtomic(keyFile(), await safeStorage.encryptStringAsync(key), { mode: 0o600 });
}

/** the key, '' when there is none or it can't be decrypted any more (another account, a reset keyring) */
export async function readClaudeKey(): Promise<string> {
	let encrypted: Buffer;
	try {
		encrypted = await fs.readFile(keyFile());
	} catch {
		return '';
	}
	try {
		const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(encrypted);
		if (shouldReEncrypt) await saveClaudeKey(result).catch(() => {}); // the system's key was rotated
		return result;
	} catch {
		return '';
	}
}

/** One Messages API request with the kept key. The answer's status and JSON go back to the page, which reads them. */
export async function askClaude(
	request: Record<string, unknown>
): Promise<{ status: number; answer: unknown }> {
	const key = await readClaudeKey();
	if (!key) throw new Error('Add your Claude API key first (Settings → Claude).');
	let response: Response;
	try {
		response = await net.fetch(MESSAGES_URL, {
			method: 'POST',
			body: JSON.stringify(request),
			headers: {
				'content-type': 'application/json',
				'x-api-key': key,
				'anthropic-version': '2023-06-01'
			},
			signal: AbortSignal.timeout(120000)
		});
	} catch {
		throw new Error("Couldn't reach Claude. Check the internet connection.");
	}
	const answer: unknown = await response.json().catch(() => null);
	return { status: response.status, answer };
}
