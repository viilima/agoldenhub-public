// The user's own Claude API key. The desktop app keeps it itself, encrypted by the system (the `claudeKey` call,
// packages/desktop/src/core/secret.ts), and the page only learns whether there is one. Elsewhere (Android, a plain
// browser) it stays in this device's localStorage. agc.ts sends requests the same two ways.
import { errorMessage } from '@agoldenhub/types';
import { callRecord } from '#lib/bridge.js';
import { read, remove, write } from '#lib/storage.js';

const STORAGE_KEY = 'agc.key';
const SAVED = 'Key saved.';
const SAVED_BY_HOST = 'Key saved, encrypted by this computer.';

/** the desktop app keeps the key (window.HUBW is its bridge) */
export const hostKeepsKey = (): boolean => !!window.HUBW;

class ClaudeKey {
	/** the key, only where the page keeps it itself: always '' under the desktop app */
	value = $state(hostKeepsKey() ? '' : (read(STORAGE_KEY, '') ?? ''));
	/** is there a key (under the desktop app: as its last answer said) */
	has = $state(!!this.value);
	/** the line under the key field */
	message = $state(this.value ? SAVED : '');

	/**
	 * Once, at start, under the desktop app: whether it has a key. A key an earlier version left in localStorage moves
	 * into it first, and leaves localStorage only once the app has kept it.
	 */
	async load(): Promise<void> {
		if (!hostKeepsKey()) return;
		const earlier = read(STORAGE_KEY, '') ?? '';
		try {
			const answer = await callRecord('claudeKey', earlier ? { key: earlier } : {});
			if (earlier) remove(STORAGE_KEY);
			this.has = answer.has === true;
			this.message = this.has ? SAVED_BY_HOST : '';
		} catch (error) {
			this.message = errorMessage(error);
		}
	}

	/** keeps what was typed (trimmed; empty removes the key) */
	async save(typed: string): Promise<void> {
		const key = typed.trim();
		if (!hostKeepsKey()) {
			this.value = key;
			this.has = !!key;
			write(STORAGE_KEY, key);
			this.message = key ? SAVED : 'Key removed.';
			return;
		}
		this.message = key ? 'Saving…' : 'Removing…';
		try {
			const answer = await callRecord('claudeKey', { key });
			remove(STORAGE_KEY); // an earlier version's copy, if load() couldn't move it
			this.has = answer.has === true;
			this.message = this.has ? SAVED_BY_HOST : 'Key removed.';
		} catch (error) {
			this.message = errorMessage(error);
		}
	}
}

export const claudeKey = new ClaudeKey();
