// The Claude key: kept by the host, encrypted (vaultGet / vaultSet, under the released app's name `agn.spkKey`). A key
// an older version kept in plain text in `agn.s` (`spkKey`) is handed to the host once and taken out of `agn.s`. In a
// plain browser there is no host: the key stays in `agn.s`, as the released app did without one.
import { ClaudeKey, type ClaudeKeyStore } from '@agoldenhub/page';
import { asString, isRecord } from '@agoldenhub/types';
import { call, hasHost } from '#lib/bridge.js';
import { store, stored } from '#lib/state/stored.js';
import { KEY_NAME } from './presets.js';

const PLAIN_FIELD = 'spkKey';

async function vaultGet(): Promise<string> {
	const answer = await call('vaultGet', { key: KEY_NAME });
	return isRecord(answer) ? asString(answer.value) : '';
}

async function vaultSet(value: string): Promise<void> {
	await call('vaultSet', { key: KEY_NAME, value });
}

export const keyStore: ClaudeKeyStore = {
	async load() {
		const plain = asString(stored()[PLAIN_FIELD]).trim();
		if (!hasHost()) return plain;
		const kept = await vaultGet().catch(() => '');
		if (plain && !kept) {
			// handed to the host once; if it can't take it now, it stays in agn.s and is tried again next time
			try {
				await vaultSet(plain);
				store({ [PLAIN_FIELD]: undefined });
			} catch {}
		} else if (plain) store({ [PLAIN_FIELD]: undefined });
		return kept || plain;
	},
	async save(key) {
		if (hasHost()) await vaultSet(key);
		else store({ [PLAIN_FIELD]: key || undefined });
	}
};

let key: ClaudeKey | null = null;

/** the one ClaudeKey, made the first time it is asked for (the root component asks; importing starts nothing) */
export const claudeKey = (): ClaudeKey => (key ??= new ClaudeKey(keyStore));
