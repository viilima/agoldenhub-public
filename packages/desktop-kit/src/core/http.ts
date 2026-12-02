/* httpPost: an app's page asks Claude through its main process (a page opened from disk can't always reach the API
 * itself). Only the Claude API, only https, redirects never followed. */
import { isRecord } from '../base/index.js';

/** the only address requests may go to (the Claude API) */
export const HTTP_ALLOWED = 'https://api.anthropic.com/';

/** is this the one address requests may go to? */
export function allowedUrl(url: string): boolean {
	if (!url.startsWith(HTTP_ALLOWED)) return false;
	try {
		const u = new URL(url);
		return u.protocol === 'https:' && u.host === new URL(HTTP_ALLOWED).host && !u.username;
	} catch {
		return false;
	}
}

/** the request headers the page sent: only names with string values */
export function headersOf(v: unknown): Record<string, string> {
	const out: Record<string, string> = {};
	if (!isRecord(v)) return out;
	for (const [k, x] of Object.entries(v)) if (typeof x === 'string') out[k] = x;
	return out;
}

export type PostAnswer = { status: number; body: string } | { error: 'not-allowed' | 'network' };

/** POSTs `body` to `url` (3 minutes at most: a request with web search takes a while) */
export async function post(
	url: string,
	headers: Record<string, string>,
	body: string
): Promise<PostAnswer> {
	if (!allowedUrl(url)) return { error: 'not-allowed' };
	try {
		const r = await fetch(url, {
			method: 'POST',
			headers,
			body,
			redirect: 'manual',
			signal: AbortSignal.timeout(180000)
		});
		return { status: r.status, body: await r.text() };
	} catch {
		return { error: 'network' };
	}
}
