// The user's own Claude API key, kept on this device (localStorage). Only agc.ts sends it, to api.anthropic.com.
import { read, write } from '@agoldenhub/page';

const STORAGE_KEY = 'agc.key';

class ClaudeKey {
	value = $state(read(STORAGE_KEY, '') ?? '');
	/** the line under the key field */
	message = $state(this.value ? 'Key saved.' : '');

	/** keeps what was typed (trimmed; empty removes the key) */
	save(typed: string): void {
		this.value = typed.trim();
		write(STORAGE_KEY, this.value);
		this.message = this.value ? 'Key saved.' : 'Key removed.';
	}
}

export const claudeKey = new ClaudeKey();
