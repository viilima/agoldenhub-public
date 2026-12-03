// The Claude key. With a host (desktop, Android) the host keeps it, encrypted, under the released app's name
// `agn.spkKey`, and never hands it back: the page only learns whether there is one (the `claudeKey` call), and the
// host sends the requests with it (the `claude` call, actions.ts). A key an older version kept in plain text in `agn.s`
// (`spkKey`) is handed to the host once and taken out of `agn.s`. In a plain browser there is no host: the key stays
// in `agn.s`, as the released app did without one.
import { ClaudeKey, type ClaudeKeyStore, type HiddenKeyStore } from '@agoldenhub/page';
import { asString, isRecord } from '@agoldenhub/types';
import { call, hasHost } from '#lib/bridge.js';
import { store, stored } from '#lib/state/index.js';

const PLAIN_FIELD = 'spkKey';

/** asks the host to keep `key` ('' removes it), or (no key) only whether it has one */
async function hostKey(key?: string): Promise<boolean> {
	const answer = await call('claudeKey', key === undefined ? {} : { key });
	if (!isRecord(answer) || 'error' in answer) throw new Error("The key couldn't be saved.");
	return answer.has === true;
}

export const hostStore: HiddenKeyStore = {
	hidden: true,
	async has() {
		const plain = asString(stored()[PLAIN_FIELD]).trim();
		if (!plain) return hostKey();
		// handed to the host once; if it can't take it now, it stays in agn.s and is tried again next time
		const has = await hostKey(plain);
		store({ [PLAIN_FIELD]: undefined });
		return has;
	},
	save: (key) => hostKey(key)
};

export const plainStore: ClaudeKeyStore = {
	load: () => asString(stored()[PLAIN_FIELD]).trim(),
	save(key) {
		store({ [PLAIN_FIELD]: key || undefined });
	}
};

let key: ClaudeKey | null = null;

/** the one ClaudeKey, made the first time it is asked for (the root component asks; importing starts nothing). With a
 * host, it asks the host once whether there is a key. */
export function claudeKey(): ClaudeKey {
	if (key) return key;
	key = new ClaudeKey(hasHost() ? hostStore : plainStore);
	void key.load();
	return key;
}
