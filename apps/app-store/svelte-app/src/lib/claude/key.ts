// The hub keeps the user's Claude API key on this device, in localStorage under agc.key (@agoldenhub/page ClaudeKey).
import { ClaudeKey, localKeyStore } from '@agoldenhub/page';

export const claudeKey = new ClaudeKey(localKeyStore('agc.key'));
