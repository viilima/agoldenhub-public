// The user's own Claude API key. Where it is kept is the app's choice: this device's localStorage (`localKeyStore`),
// its host handing it back to the page (a ClaudeKeyStore), or its host keeping it away from the page (a
// HiddenKeyStore: the page only learns whether there is one, and the host sends the requests). Only claude.ts sends
// it, to api.anthropic.com.
import { errorMessage } from '@agoldenhub/types';
import { read, write } from './storage.js';

/** where the key is kept */
export interface ClaudeKeyStore {
	/** the saved key ('' for none); a promise when the store has to ask first (a host) */
	load(): string | Promise<string>;
	/** keeps the key ('' removes it) */
	save(key: string): void | Promise<void>;
}

/** a host that keeps the key itself (encrypted) and never gives it to the page: it only says whether it has one */
export interface HiddenKeyStore {
	hidden: true;
	/** whether there is a key; asked by ClaudeKey.load() (at the app's start), so creating the key asks nothing */
	has(): Promise<boolean>;
	/** keeps the key ('' removes it); answers whether there is one now */
	save(key: string): Promise<boolean>;
}

/** the key in this device's localStorage, under `storageKey` (written as '' when removed) */
export const localKeyStore = (storageKey: string): ClaudeKeyStore => ({
	load: () => read(storageKey, '') ?? '',
	save: (key) => {
		write(storageKey, key);
	}
});

/** what the line under the key field says: saved (by the host: savedHidden), removed, couldn't be saved, or nothing */
export type ClaudeKeyStatus = 'saved' | 'savedHidden' | 'removed' | 'saveFailed' | '';

const ENGLISH: Record<ClaudeKeyStatus, string> = {
	saved: 'Key saved.',
	savedHidden: 'Key saved, encrypted by this computer.',
	removed: 'Key removed.',
	saveFailed: "The key couldn't be saved.",
	'': ''
};

export class ClaudeKey {
	/** the key, only where the page may hold it: always '' with a HiddenKeyStore */
	value = $state('');
	/** is there a key (with a HiddenKeyStore: as the host last said) */
	has = $state(false);
	/** the line under the key field, as a key the field puts in words (ClaudeKeyField's texts) */
	status = $state<ClaudeKeyStatus>('');
	/** the host's own words (English) when it couldn't keep or read the key; '' otherwise */
	reason = $state('');
	/** false until the store has answered (at once for a store that answers right away) */
	isLoaded = $state(false);
	#store: ClaudeKeyStore | HiddenKeyStore;
	#typed = false;

	constructor(store: ClaudeKeyStore | HiddenKeyStore) {
		this.#store = store;
		if ('hidden' in store) return;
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
		return this.status === 'saveFailed' && this.reason ? this.reason : ENGLISH[this.status];
	}

	/** Asks a HiddenKeyStore whether there is a key (once, at the app's start). Nothing to do for the other stores. */
	async load(): Promise<void> {
		const store = this.#store;
		if (!('hidden' in store)) return;
		try {
			const has = await store.has();
			if (this.#typed) return;
			this.has = has;
			this.status = has ? 'savedHidden' : '';
		} catch (error) {
			this.#failed(error);
		} finally {
			this.isLoaded = true;
		}
	}

	#receive(key: string): void {
		this.isLoaded = true;
		// a key typed before the store answered wins
		if (this.#typed) return;
		this.value = key;
		this.has = !!key;
		this.status = key ? 'saved' : '';
	}

	#failed(error: unknown): void {
		this.status = 'saveFailed';
		this.reason = errorMessage(error);
	}

	/** keeps what was typed (trimmed; empty removes the key); settles once the store has it */
	async save(typed: string): Promise<void> {
		this.#typed = true;
		this.reason = '';
		const key = typed.trim();
		const store = this.#store;
		if ('hidden' in store) {
			try {
				this.has = await store.save(key);
				this.status = this.has ? 'savedHidden' : 'removed';
			} catch (error) {
				this.#failed(error);
			}
			return;
		}
		this.value = key;
		this.has = !!key;
		this.status = key ? 'saved' : 'removed';
		try {
			await store.save(key);
		} catch {
			this.status = 'saveFailed';
		}
	}
}
