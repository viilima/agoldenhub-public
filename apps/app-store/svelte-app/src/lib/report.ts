// Errors the page couldn't show, sent to the host's `log` call (desktop: a line in the update log; Android: logcat), so
// a packaged app without devtools still leaves a trace. Callers: src/hooks.client.ts and the boundaries in Hub.svelte.
// docs/errors-and-csp.md has the whole path.
import { errorMessage } from '@agoldenhub/types';
import { call } from '#lib/bridge.js';

/** a broken render or a repeating timer can throw the same thing again and again: each text goes once, and this many at most */
const MOST = 20;
const sent = new Set<string>();

/** what the error says, and where it was thrown (the first line of its stack below the message) */
function describe(error: unknown): string {
	const message = errorMessage(error);
	const at =
		error instanceof Error ? error.stack?.split('\n').find((line) => /^\s+at /.test(line)) : '';
	return at ? `${message} (${at.trim()})` : message;
}

/** Sends `where: error` to the host's log. Never throws: it runs inside error handlers. */
export function report(where: string, error: unknown): void {
	try {
		const text = `${where}: ${describe(error)}`.slice(0, 2000);
		if (sent.has(text) || sent.size >= MOST) return;
		sent.add(text);
		console.error(`[aGoldenHub] ${where}`, error);
		// a plain browser has no host: the call rejects, and that is fine
		Promise.resolve()
			.then(() => call('log', { text }))
			.catch(() => {});
	} catch {}
}
