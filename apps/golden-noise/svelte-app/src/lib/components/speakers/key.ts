// The Claude key: kept by the host, encrypted (vaultGet / vaultSet, under the released app's name `agn.spkKey`). A key
// an older version kept in plain text in `agn.s` (`spkKey`) is handed to the host once and taken out of `agn.s`. In a
// plain browser there is no host: the key stays in `agn.s`, as the released app did without one (@agoldenhub/page's
// hostKeyStore).
import { ClaudeKey, hostKeyStore } from '@agoldenhub/page';
import { asString } from '@agoldenhub/types';
import { call, hasHost } from '#lib/bridge.js';
import { store, stored } from '#lib/state/index.js';
import { KEY_NAME } from './presets.js';

const PLAIN_FIELD = 'spkKey';

export const keyStore = hostKeyStore({
	call,
	hasHost,
	vaultKey: KEY_NAME,
	plain: {
		read: () => asString(stored()[PLAIN_FIELD]),
		write: (value) => {
			store({ [PLAIN_FIELD]: value });
		}
	}
});

let key: ClaudeKey | null = null;

/** the one ClaudeKey, made the first time it is asked for (the root component asks; importing starts nothing) */
export const claudeKey = (): ClaudeKey => (key ??= new ClaudeKey(keyStore));
