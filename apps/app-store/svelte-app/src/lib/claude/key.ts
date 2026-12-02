// The user's own Claude API key (@agoldenhub/page ClaudeKey). The desktop app keeps it itself, encrypted by the
// system (the `claudeKey` call, packages/desktop/src/core/secret.ts), and the page only learns whether there is one.
// Elsewhere (Android, a plain browser) it stays in this device's localStorage, under agc.key. agc.ts sends requests
// the same two ways.
import {
	ClaudeKey,
	type SealedClaudeKeyStore,
	localKeyStore,
	read,
	remove
} from '@agoldenhub/page';
import { callRecord } from '#lib/bridge.js';

const STORAGE_KEY = 'agc.key';

/** the desktop app keeps the key (window.HUBW is its bridge) */
export const hostKeepsKey = (): boolean => !!window.HUBW;

/** the desktop app's keeping, through its `claudeKey` call: it answers only whether it has a key */
const desktopStore: SealedClaudeKeyStore = {
	sealed: true,
	/** A key an earlier version left in localStorage moves into the app first, and leaves localStorage only once the
	 * app has kept it. */
	async has() {
		const earlier = read(STORAGE_KEY, '') ?? '';
		const answer = await callRecord('claudeKey', earlier ? { key: earlier } : {});
		if (earlier) remove(STORAGE_KEY);
		return answer.has === true;
	},
	async save(key) {
		const answer = await callRecord('claudeKey', { key });
		return answer.has === true;
	}
};

export const claudeKey = new ClaudeKey(hostKeepsKey() ? desktopStore : localKeyStore(STORAGE_KEY));
