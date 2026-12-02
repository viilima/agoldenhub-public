// The user's own Claude API key. Where it is kept is the app's choice (a ClaudeKeyStore): this device's localStorage
// (`localKeyStore`), or its host, encrypted. Only claude.ts sends it, to api.anthropic.com.
import { read, write } from './storage.js';

/** where the key is kept */
export interface ClaudeKeyStore {
	/** the saved key ('' for none); a promise when the store has to ask first (a host) */
	load(): string | Promise<string>;
	/** keeps the key ('' removes it) */
	save(key: string): void | Promise<void>;
}

/** the key in this device's localStorage, under `storageKey` (written as '' when removed) */
export const localKeyStore = (storageKey: string): ClaudeKeyStore => ({
	load: () => read(storageKey, '') ?? '',
	save: (key) => {
		write(storageKey, key);
	}
});

/** what the line under the key field says: saved, removed, couldn't be saved, or nothing */
export type ClaudeKeyStatus = 'saved' | 'removed' | 'saveFailed' | '';

const ENGLISH: Record<ClaudeKeyStatus, string> = {
	saved: 'Key saved.',
	removed: 'Key removed.',
	saveFailed: "The key couldn't be saved.",
	'': ''
};

export class ClaudeKey {
	value = $state('');
	/** the line under the key field, as a key the field puts in words (ClaudeKeyField's texts) */
	status = $state<ClaudeKeyStatus>('');
	/** false until the store has answered (at once for a store that answers right away) */
	isLoaded = $state(false);
	#store: ClaudeKeyStore;
	#typed = false;

	constructor(store: ClaudeKeyStore) {
		this.#store = store;
		const loaded = store.load();
		if (typeof loaded === 'string') this.#receive(loaded);
		else
			loaded.then(
				(key) => {
					this.#receive(key);
				},
				() => {
					this.#receive('');
				}
			);
	}

	/** the line under the key field in English */
	get message(): string {
		return ENGLISH[this.status];
	}

	#receive(key: string): void {
		this.isLoaded = true;
		// a key typed before the store answered wins
		if (this.#typed) return;
		this.value = key;
		this.status = key ? 'saved' : '';
	}

	/** keeps what was typed (trimmed; empty removes the key) */
	save(typed: string): void {
		this.#typed = true;
		this.value = typed.trim();
		this.status = this.value ? 'saved' : 'removed';
		Promise.resolve(this.#store.save(this.value)).catch(() => {
			this.status = 'saveFailed';
		});
	}
}
