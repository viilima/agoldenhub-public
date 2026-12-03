/* Secrets (API keys, sign-in tokens): never written in plain text. Kept in userData/vault.json, each one encrypted by
 * the system for this user (Windows: DPAPI, through Electron's safeStorage; Linux: the system keyring), as
 * { "<key>": "<base64 of the encrypted bytes>" }: the same file and format aGolden apps have always written, so a secret
 * kept by an earlier version is still read (Electron's asynchronous safeStorage reads what its older synchronous calls
 * wrote). When the system can't encrypt (a Linux without a keyring) a secret is kept for this run only and not written
 * at all. */
import path from 'node:path';
import { app, safeStorage } from 'electron';
import { isRecord, keepBackup, readJsonKeptSync, writeFileAtomic } from '../base/index.js';

const file = (): string => path.join(app.getPath('userData'), 'vault.json');
let vault: Record<string, unknown> | null = null;
const memOnly = new Map<string, string>();
/** the last write: writes go one after the other (they share a temporary name) */
let writing: Promise<void> = Promise.resolve();

/** can the system encrypt for this user? */
export async function canEncrypt(): Promise<boolean> {
	try {
		// a Linux without a keyring: Electron would "encrypt" with a fixed, public password, which is plain text
		if (process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text')
			return false;
		return await safeStorage.isAsyncEncryptionAvailable();
	} catch {
		return false;
	}
}
/**
 * vault.json, read once. A vault.json that isn't JSON is set aside (vault.json.bad-<time>), never written over, and its
 * last good copy (vault.json.bak) is read instead when there is one. One that can't be read at all (no permission)
 * throws, so nothing writes over it either.
 */
function load(): Record<string, unknown> {
	if (vault) return vault;
	const kept = readJsonKeptSync(file());
	vault = kept.ok && isRecord(kept.value) ? { ...kept.value } : {};
	if (kept.ok && !kept.fromBackup) void keepBackup(file());
	return vault;
}

/** the secret kept under `key`, '' when there is none (or it can't be read on this system) */
export async function vaultGet(key: string): Promise<string> {
	const kept = memOnly.get(key);
	if (kept !== undefined) return kept;
	let v: unknown;
	try {
		v = load()[key];
	} catch {
		return ''; // vault.json can't be read now (permissions): no secret, and nothing is written over it
	}
	if (typeof v !== 'string' || !(await canEncrypt())) return '';
	try {
		const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(
			Buffer.from(v, 'base64')
		);
		// the system's key changed: kept again with the new one (if that fails, the old one still reads)
		if (shouldReEncrypt) await vaultSet(key, result).catch(() => false);
		return result;
	} catch {
		return '';
	}
}

/**
 * Keeps `value` under `key` ('' removes it). Answers whether it is kept encrypted on disk (false: only while the app
 * runs). Rejects when vault.json can't be written.
 */
export async function vaultSet(key: string, value: string): Promise<boolean> {
	const v = load();
	let safe = true;
	if (!value) {
		delete v[key];
		memOnly.delete(key);
	} else if (!(await canEncrypt())) {
		memOnly.set(key, value);
		delete v[key];
		safe = false;
	} else {
		v[key] = (await safeStorage.encryptStringAsync(value)).toString('base64');
		memOnly.delete(key);
	}
	const text = JSON.stringify(v);
	const job = writing.then(() => writeFileAtomic(file(), text, { mode: 0o600 }));
	writing = job.catch(() => {});
	await job;
	return safe;
}
