/* Claude for an app, with the user's own Claude API key (console.anthropic.com). The key is sent only to
 * api.anthropic.com. `claude({ key, transport? })` gives:
 *   ready()             is there a key?
 *   ask(app, request)   one Messages API request -> the answer (JSON); throws a ClaudeError: English words in
 *                       `message`, and a `code` an app can put in its own words
 *   replyText(answer) / toolInput(answer)   the answer's text / its tool input
 *   markdownToHtml(markdown)   the answer's light Markdown as blocks to draw
 * The key is a ClaudeKey (claude-key.svelte.ts); its field (Settings → Claude) is ClaudeKeyField in
 * @agoldenhub/svelte-components. The request goes out with fetch, or through the app's host (`transport`). */
import { isRecord } from '@agoldenhub/types';

/**
 * Why Claude gave no answer: no key, no connection, the key refused, too busy, another HTTP status (`http:<status>`),
 * or an answer whose tool input couldn't be read.
 */
export type ClaudeErrorCode =
	'no-key' | 'offline' | 'bad-key' | 'busy' | `http:${number}` | 'unreadable';

/** what ask() and toolInput() throw: `message` in English (as shown so far), `code` for an app's own words */
export class ClaudeError extends Error {
	readonly code: ClaudeErrorCode;
	/** the API's own reason (its error message, in English), '' when it gave none */
	readonly reason: string;

	constructor(code: ClaudeErrorCode, message: string, reason = '') {
		super(message);
		this.name = 'ClaudeError';
		this.code = code;
		this.reason = reason;
	}
}

/** a Messages API request, as it is sent */
type ClaudeRequest = Record<string, unknown>;

/** one POST to the Messages API, as the transport is to send it */
export interface ClaudeHttpRequest {
	url: string;
	/** the request as JSON */
	body: string;
	headers: Record<string, string>;
}
/** what came back: the HTTP status and the body as JSON (null when it isn't JSON) */
export interface ClaudeHttpResponse {
	status: number;
	body: unknown;
}
/** sends the request; rejects only when it couldn't be sent or no answer came (no connection) */
export type ClaudeTransport = (request: ClaudeHttpRequest) => Promise<ClaudeHttpResponse>;

/** the page sends the request itself */
export const fetchTransport: ClaudeTransport = async ({ url, body, headers }) => {
	const response = await fetch(url, { method: 'POST', body, headers });
	const answer: unknown = await response.json().catch(() => null);
	return { status: response.status, body: answer };
};

export interface ClaudeOptions {
	/** the user's key (a ClaudeKey); read at every call. `has` (when given) says whether there is one, for a key the
	 * host keeps and the page never sees (its transport adds it) */
	key: { readonly value: string; readonly has?: boolean };
	/** how the request goes out (default: fetch from the page) */
	transport?: ClaudeTransport;
}

type ContentBlock =
	| { type: 'text'; text: string }
	| { type: 'tool_use'; input: Record<string, unknown> }
	| { type: 'other' };

/** the part of a Messages API answer that is used here */
export interface ClaudeAnswer {
	content: ContentBlock[];
	/** the answer as it came (unchecked): for what the blocks above leave out (citations, stop_reason, handing a paused
	 * turn's content back) */
	raw?: unknown;
}

function parseBlock(raw: unknown): ContentBlock {
	if (isRecord(raw)) {
		if (raw.type === 'text' && typeof raw.text === 'string')
			return { type: 'text', text: raw.text };
		if (raw.type === 'tool_use')
			return { type: 'tool_use', input: isRecord(raw.input) ? raw.input : {} };
	}
	return { type: 'other' };
}

/** what the Messages API answered; anything that isn't an answer has no content */
function parseAnswer(raw: unknown): ClaudeAnswer {
	return {
		content: isRecord(raw) && Array.isArray(raw.content) ? raw.content.map(parseBlock) : []
	};
}

/** the reason in an error answer, or "" */
function errorReason(raw: unknown): string {
	if (!isRecord(raw)) return '';
	const error = raw.error;
	if (isRecord(error) && typeof error.message === 'string') return error.message;
	return typeof error === 'string' ? error : '';
}

const replyText = (answer: ClaudeAnswer): string =>
	answer.content
		.map((block) => (block.type === 'text' ? block.text : ''))
		.join('')
		.trim();

const toolInput = (answer: ClaudeAnswer): Record<string, unknown> => {
	for (const block of answer.content) if (block.type === 'tool_use') return block.input;
	throw new ClaudeError('unreadable', "Claude's answer couldn't be read.");
};

/** a piece of a line: plain, or **bold** */
export interface MdPart {
	bold: boolean;
	text: string;
}
export type MdBlock = { kind: 'ul'; items: MdPart[][] } | { kind: 'h4' | 'p'; parts: MdPart[] };

/** a line's text with its **bold** pieces told apart */
function parts(line: string): MdPart[] {
	const result: MdPart[] = [];
	let from = 0;
	for (const match of line.matchAll(/\*\*(.+?)\*\*/g)) {
		if (match.index > from) result.push({ bold: false, text: line.slice(from, match.index) });
		result.push({ bold: true, text: match[1] ?? '' });
		from = match.index + match[0].length;
	}
	if (from < line.length) result.push({ bold: false, text: line.slice(from) });
	return result;
}

/** Light Markdown (bold, bullets, headings) as blocks to draw, for showing Claude's text. Text only: nothing in
 * Claude's answer can turn into markup. */
function markdownToHtml(markdown: string): MdBlock[] {
	const blocks: MdBlock[] = [];
	let list: MdPart[][] | null = null;
	for (const line of markdown.split('\n')) {
		if (/^\s*[-*•] /.test(line)) {
			if (!list) {
				list = [];
				blocks.push({ kind: 'ul', items: list });
			}
			list.push(parts(line.replace(/^\s*[-*•] /, '')));
			continue;
		}
		list = null;
		if (/^#{1,4} /.test(line)) blocks.push({ kind: 'h4', parts: parts(line.replace(/^#+ /, '')) });
		else if (line.trim()) blocks.push({ kind: 'p', parts: parts(line) });
	}
	return blocks;
}

export interface Claude {
	ready: () => boolean;
	ask: (app: string, request: ClaudeRequest) => Promise<ClaudeAnswer>;
	replyText: (answer: ClaudeAnswer) => string;
	toolInput: (answer: ClaudeAnswer) => Record<string, unknown>;
	markdownToHtml: (markdown: string) => MdBlock[];
}

export function claude({ key, transport = fetchTransport }: ClaudeOptions): Claude {
	const ready = (): boolean => key.has ?? !!key.value;

	async function ask(app: string, request: ClaudeRequest): Promise<ClaudeAnswer> {
		if (!ready())
			throw new ClaudeError('no-key', 'Add your Claude API key first (Settings → Claude).');
		let response: ClaudeHttpResponse;
		try {
			response = await transport({
				url: 'https://api.anthropic.com/v1/messages',
				body: JSON.stringify(request),
				headers: {
					'content-type': 'application/json',
					'x-api-key': key.value,
					'anthropic-version': '2023-06-01',
					'anthropic-dangerous-direct-browser-access': 'true'
				}
			});
		} catch {
			throw new ClaudeError('offline', "Couldn't reach Claude. Check the internet connection.");
		}
		const { status, body: answer } = response;
		if (status === 401)
			throw new ClaudeError(
				'bad-key',
				"That Claude API key isn't accepted. Check it in Settings → Claude."
			);
		if (status === 429 || status === 529)
			throw new ClaudeError('busy', 'Claude is busy right now. Try again in a minute.');
		if (status < 200 || status > 299) {
			const reason = errorReason(answer);
			throw new ClaudeError(
				`http:${status}`,
				reason || `Claude couldn't answer (${status}).`,
				reason
			);
		}
		return { ...parseAnswer(answer), raw: answer };
	}

	return { ready, ask, replyText, toolInput, markdownToHtml };
}
