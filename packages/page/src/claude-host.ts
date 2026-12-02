// Claude through the page's host: the host keeps the user's key encrypted (its `vaultGet` / `vaultSet` calls) and sends
// the requests (`httpPost`, only to api.anthropic.com), since a page opened from disk can't always reach the API itself.
// In a plain browser there is no host: the key stays where the app kept it in plain text before (`plain`).
import { asNumber, asString, isRecord } from '@agoldenhub/types';
import type { ClaudeTransport } from './claude.js';
import type { ClaudeKeyStore } from './claude-key.svelte.js';

/** the page's call to its host (a `hostBridge`'s `call`) */
export type HostCall = (name: string, args?: Record<string, unknown>) => Promise<unknown>;

/** the host sends the request (`httpPost` → `{ status, body }`, the body as text) */
export const hostTransport =
	(call: HostCall): ClaudeTransport =>
	async ({ url, headers, body }) => {
		const answer = await call('httpPost', { url, headers, body });
		const status = isRecord(answer) ? asNumber(answer.status) : 0;
		let parsed: unknown = null;
		try {
			parsed = JSON.parse(isRecord(answer) ? asString(answer.body) : '');
		} catch {}
		return { status, body: parsed };
	};

export interface HostKeyStoreOptions {
	call: HostCall;
	/** inside the app (not a plain browser) */
	hasHost: () => boolean;
	/** the key's name in the host's vault (the released app's, so a key it kept is still found) */
	vaultKey: string;
	/** where a key was kept in plain text before: read it, or write it (`undefined` removes it) */
	plain: { read(): string; write(value: string | undefined): void };
}

/**
 * The key kept by the host, encrypted. A key an older version kept in plain text is handed to the host once and taken
 * out of plain text (if the host can't take it now, it stays and is tried again next time; a key the host already has
 * wins). Without a host the plain-text place is the store.
 */
export function hostKeyStore({
	call,
	hasHost,
	vaultKey,
	plain
}: HostKeyStoreOptions): ClaudeKeyStore {
	const vaultGet = async (): Promise<string> => {
		const answer = await call('vaultGet', { key: vaultKey });
		return isRecord(answer) ? asString(answer.value) : '';
	};
	const vaultSet = async (value: string): Promise<void> => {
		await call('vaultSet', { key: vaultKey, value });
	};
	return {
		async load() {
			const old = plain.read().trim();
			if (!hasHost()) return old;
			let kept: string;
			try {
				kept = await vaultGet();
			} catch {
				// the vault didn't answer: use the old key for now, and hand it over another time (never over a kept one)
				return old;
			}
			if (old && !kept) {
				try {
					await vaultSet(old);
					plain.write(undefined);
				} catch {}
			} else if (old) plain.write(undefined);
			return kept || old;
		},
		async save(key) {
			if (hasHost()) await vaultSet(key);
			else plain.write(key || undefined);
		}
	};
}
