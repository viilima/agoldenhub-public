// The trust boundary between the page and the machine. Nothing here touches Electron or the disk, so it is testable
// alone (tests/base/security.test.ts). Everything the page sends is untrusted input until it passed through here.
import { asBoolean, asString, isRecord } from '@agoldenhub/types';

/** Only http(s) goes to the user's browser; no file:, javascript:, custom protocol handlers, or malformed URLs. */
function isWebUrl(url: unknown): boolean {
	try {
		const { protocol } = new URL(String(url));
		return protocol === 'https:' || protocol === 'http:';
	} catch {
		return false;
	}
}

/**
 * The page may reload itself (a new language) or go to another file of its own folder, never anywhere else: no other
 * file:// path (a local file elsewhere would run with the window's preload), no web page. A page the app serves itself
 * at an http address of its own (servePage, core/serve.ts) may likewise only stay on that address, inside its folder.
 * @param url where the window is asked to go
 * @param pageUrl the page's own URL: file:// of the built page, or the http:// address the app serves it at
 */
function isInternalNavigation(url: string, pageUrl: string): boolean {
	try {
		const to = new URL(url),
			page = new URL(pageUrl);
		if (to.protocol !== page.protocol || to.host !== page.host) return false;
		if (page.protocol !== 'file:' && page.protocol !== 'http:') return false;
		// URL() has already resolved "..", also written as %2e%2e
		const dir = page.pathname.slice(0, page.pathname.lastIndexOf('/') + 1);
		return to.pathname.startsWith(dir);
	} catch {
		return false;
	}
}

/**
 * Only the app's own window may call in: the sender's main frame must be the page itself (file://…/page/index.html,
 * or the http address the app serves it at), never a page that navigated or embedded elsewhere.
 * @param event an ipcMain event
 * @param pageUrl the page's own URL
 */
function isTrustedSender(
	event: { senderFrame?: { url?: string } | null },
	pageUrl: string
): boolean {
	const url = event.senderFrame?.url;
	if (typeof url !== 'string') return false;
	const bare = (u: string) => u.split('#')[0]?.split('?')[0];
	return bare(url) === bare(pageUrl);
}

/** What the page sends with a call: untrusted, so every value is `unknown` until a helper below narrows it. */
type CallArgs = Record<string, unknown>;
type CallTable = Record<string, (args: CallArgs) => unknown>;

/** a string argument, '' when it is missing or isn't a string */
const argStr = (args: CallArgs, name: string): string => asString(args[name]);
/** a boolean argument: true only for `true` */
const argBool = (args: CallArgs, name: string): boolean => asBoolean(args[name]);

/**
 * A call table the page can reach: only its own entries (never `constructor`, `__proto__`, …), arguments are always a
 * plain object, and every failure becomes `{ error }` instead of a thrown error that leaks a stack.
 */
function createRouter(table: CallTable): (name: unknown, args: unknown) => Promise<unknown> {
	return async (name, args) => {
		if (typeof name !== 'string' || !Object.hasOwn(table, name)) return { error: 'Not found' };
		const handler = table[name];
		if (!handler) return { error: 'Not found' };
		try {
			return await handler(isRecord(args) ? args : {});
		} catch (e) {
			return { error: e instanceof Error && e.message ? e.message : 'Something went wrong.' };
		}
	};
}

export { isWebUrl, isInternalNavigation, isTrustedSender, createRouter, argStr, argBool };
export type { CallArgs, CallTable };
