// Claude for the hub ("What's new"), with the key from key.ts (@agoldenhub/page claude): sent by the desktop app's
// main process when it keeps the key (the `claude` call), else from the page with fetch.
import { type ClaudeTransport, claude as claudeWith, fetchTransport } from '@agoldenhub/page';
import { callRecord } from '#lib/bridge.js';
import { claudeKey, hostKeepsKey } from './key.js';

/** the desktop app sends it, with the key only it holds */
const throughHost: ClaudeTransport = async ({ body }) => {
	const reply = await callRecord('claude', { request: JSON.parse(body) as unknown });
	return { status: typeof reply.status === 'number' ? reply.status : 0, body: reply.answer };
};

export const claude = claudeWith({
	key: claudeKey,
	transport: (request) => (hostKeepsKey() ? throughHost : fetchTransport)(request)
});
