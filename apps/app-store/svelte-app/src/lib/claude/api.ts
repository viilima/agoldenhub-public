// Claude for the hub ("What's new"), with the key from key.ts (@agoldenhub/page claude). The key stays on this device
// and is sent only to api.anthropic.com: by the desktop app's main process when it keeps the key (the `claude` call),
// else from the page with fetch.
import { type ClaudeTransport, claude as makeClaude, fetchTransport } from '@agoldenhub/page';
import { callRecord } from '#lib/bridge.js';
import { claudeKey, hostKeepsKey } from './key.js';

/** the desktop app sends it, with the key only it holds */
const desktopTransport: ClaudeTransport = async ({ body }) => {
	const request: unknown = JSON.parse(body);
	const reply = await callRecord('claude', { request });
	return { status: typeof reply.status === 'number' ? reply.status : 0, body: reply.answer };
};

export const claude = makeClaude({
	key: claudeKey,
	transport: (request) => (hostKeepsKey() ? desktopTransport : fetchTransport)(request)
});
