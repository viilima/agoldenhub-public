// The user's own Claude API key. Where it is kept is the app's choice: a ClaudeKeyStore (this device's localStorage,
// `localKeyStore`, or a host that hands the key back), or a SealedClaudeKeyStore (a host that keeps it encrypted and
// never gives it back: the page only learns whether there is one, and the host sends Claude's requests). Only
// claude.ts sends it, to api.anthropic.com.
import { errorMessage } from '@agoldenhub/types';
import { read, write } from './storage.js';

/** where the key is kept, when the page may hold it */
export interface ClaudeKeyStore {
	/** the saved key ('' for none); a promise when the store has to ask first (a host) */
	load(): string | Promise<string>;
	/** keeps the key ('' removes it) */
	save(key: string): void | Promise<void>;
}

/** a host that keeps the key itself (encrypted): the page never holds it */
export interface SealedClaudeKeyStore {
	readonly sealed: true;
	/** is there a key? Rejects, with a readable reason, when the host can't tell (no keyring…) */
	has(): Promise<boolean>;
	/** keeps the key ('' removes it); is there one now? Rejects with a readable reason */
	save(key: string): Promise<boolean>;
}

/** the key in this device's localStorage, under `storageKey` (written as '' when removed) */
export const localKeyStore = (storageKey: string): ClaudeKeyStore => ({
	load: () => read(storageKey, '') ?? '',
	save: (key) => {
		write(storageKey, key);
	}
});

/**
 * what the line under the key field says: saved (here, or sealed by the host), removed, being saved or removed,
 * couldn't be saved, the host's own reason (`error`), or nothing
 */
export type ClaudeKeyStatus =
	| 'saved'
	| 'sealed'
	| 'removed'
	| 'saving'
	| 'removing'
	| 'saveFailed'
	| 'error'
	| '';

const ENGLISH: Record<Exclude<ClaudeKeyStatus, 'error'>, string> = {
	saved: 'Key saved.',
	sealed: 'Key saved, encrypted by this computer.',
	removed: 'Key removed.',
	saving: 'Saving…',
	removing: 'Removing…',
	saveFailed: "The key couldn't be saved.",
	'': ''
};

const isSealed = (store: ClaudeKeyStore | SealedClaudeKeyStore): store is SealedClaudeKeyStore =>
	'sealed' in store;

export class ClaudeKey {
	/** the key, only where the page keeps it itself: always '' with a sealed store */
	value = $state('');
	/** is there a key (with a sealed store: as the host last said) */
	has = $state(false);
	/** the line under the key field, as a key the field puts in words (ClaudeKeyField's texts) */
	status = $state<ClaudeKeyStatus>('');
	/** the host's reason, when `status` is 'error' (English, as the host gave it) */
	error = $state('');
	/** false until the store has answered (at once for a store that answers right away) */
	isLoaded = $state(false);
	/** a sealed store: the host keeps the key, and sends Claude's requests itself */
	readonly isSealed: boolean;
	#store: ClaudeKeyStore | SealedClaudeKeyStore;
	#typed = false;

	/** A sealed store is asked only by `load()` (once the page is up); any other store at once. */
	constructor(store: ClaudeKeyStore | SealedClaudeKeyStore) {
		this.#store = store;
		this.isSealed = isSealed(store);
		if (isSealed(store)) return;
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
		return this.status === 'error' ? this.error : ENGLISH[this.status];
	}

	/** A sealed store: asks the host whether it has a key (nothing to do for any other store). */
	async load(): Promise<void> {
		const store = this.#store;
		if (!isSealed(store)) return;
		try {
			const has = await store.has();
			if (this.#typed) return;
			this.has = has;
			this.status = has ? 'sealed' : '';
		} catch (error) {
			this.#fail(error);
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

	#fail(error: unknown): void {
		this.error = errorMessage(error);
		this.status = 'error';
	}

	/**
	 * keeps what was typed (trimmed; empty removes the key). A store the page holds the key for: the key and the line
	 * change at once. A sealed store: settles once the host has answered.
	 */
	async save(typed: string): Promise<void> {
		this.#typed = true;
		const key = typed.trim();
		const store = this.#store;
		if (!isSealed(store)) {
			this.value = key;
			this.has = !!key;
			this.status = key ? 'saved' : 'removed';
			try {
				await store.save(key);
			} catch {
				this.status = 'saveFailed';
			}
			return;
		}
		this.status = key ? 'saving' : 'removing';
		try {
			this.has = await store.save(key);
			this.status = this.has ? 'sealed' : 'removed';
		} catch (error) {
			this.#fail(error);
		}
	}
}
