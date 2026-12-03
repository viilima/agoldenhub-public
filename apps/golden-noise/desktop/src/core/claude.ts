/* The speaker lookup's Claude key and requests (claudeKey / claude). The key is kept here, encrypted (the kit's vault,
 * under the released app's name `agn.spkKey`), and never goes back to the page: the page only learns whether there is
 * one, and hands over the request, which is sent from here with the key. Only the Claude API, only https, redirects
 * never followed (core/http.ts). */
import { vaultGet, vaultSet } from '@agoldenhub/desktop-kit/core';
import { HTTP_ALLOWED } from '../base/index.js';
import { post } from './http.js';

/** the vault entry: the released app's name for it */
export const CLAUDE_KEY = 'agn.spkKey';
/** a request longer than this isn't sent (a lookup's request, with its search turns, stays far below) */
export const MAX_REQUEST = 200_000;

/** Keeps `key` when one is given ('' removes it); answers whether there is one now and whether it is encrypted. */
export async function claudeKey(
	key: string | undefined
): Promise<{ has: boolean; safe?: boolean }> {
	let safe: boolean | undefined;
	if (key !== undefined) safe = await vaultSet(CLAUDE_KEY, key.trim());
	const has = !!(await vaultGet(CLAUDE_KEY));
	return safe === undefined ? { has } : { has, safe };
}

export type ClaudeAnswer =
	| { status: number; answer: unknown }
	| { error: 'no-key' | 'too-long' | 'not-allowed' | 'network' };

/** Sends one Messages API request with the kept key: `{ status, answer }` (the answer as JSON, null when it isn't). */
export async function askClaude(request: Record<string, unknown>): Promise<ClaudeAnswer> {
	const body = JSON.stringify(request);
	if (body.length > MAX_REQUEST) return { error: 'too-long' };
	const key = await vaultGet(CLAUDE_KEY);
	if (!key) return { error: 'no-key' };
	const r = await post(
		`${HTTP_ALLOWED}v1/messages`,
		{
			'content-type': 'application/json',
			'x-api-key': key,
			'anthropic-version': '2023-06-01'
		},
		body
	);
	if ('error' in r) return r;
	let answer: unknown = null;
	try {
		answer = JSON.parse(r.body);
	} catch {}
	return { status: r.status, answer };
}
