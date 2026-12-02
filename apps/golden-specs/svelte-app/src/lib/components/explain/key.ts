// The Claude key: kept by the host, encrypted (vaultGet / vaultSet, under the released app's name `agc.key`). The
// released page, without a vault, kept it as the raw string in localStorage `agc.key`: such a key is handed to the host
// once and taken out of localStorage. In a plain browser there is no host: the key stays in that localStorage entry
// (@agoldenhub/page's hostKeyStore).
import {
	ClaudeKey,
	type ClaudeKeyStore,
	hostKeyStore,
	read,
	remove,
	write
} from '@agoldenhub/page';
import { call, hasHost } from '#lib/bridge.js';
import { KEY_NAME } from './presets.js';

export const keyStore = hostKeyStore({
	call,
	hasHost,
	vaultKey: KEY_NAME,
	plain: {
		read: () => read(KEY_NAME, '') ?? '',
		write: (value) => {
			if (value === undefined) remove(KEY_NAME);
			else write(KEY_NAME, value);
		}
	}
});

/** the store's first answer, so a press of Explain it before it came waits for it */
let loading: Promise<string> | null = null;
const watched: ClaudeKeyStore = {
	load: () => (loading = Promise.resolve(keyStore.load())),
	save: (value) => keyStore.save(value)
};

let key: ClaudeKey | null = null;

/** the one ClaudeKey, made the first time it is asked for (importing starts nothing) */
export const claudeKey = (): ClaudeKey => (key ??= new ClaudeKey(watched));

/** the ClaudeKey once its store has answered */
export async function loadedKey(): Promise<ClaudeKey> {
	const k = claudeKey();
	await loading?.catch(() => '');
	return k;
}
