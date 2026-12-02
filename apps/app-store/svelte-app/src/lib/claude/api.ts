/* Claude for this app, with your own Claude API key (console.anthropic.com). The key stays on this device and is
 * sent only to api.anthropic.com: by the desktop app's main process when it keeps the key (the `claude` call), else
 * from here.
 *   claude.ready()             is there a key?
 *   claude.ask(app, request)   one Messages API request -> the answer (JSON); throws with a readable message
 *   claude.replyText(answer) / claude.toolInput(answer) the answer's text / its tool input
 *   claude.markdownToHtml(markdown) the answer's light Markdown as safe HTML
 * The key is held by key.svelte.ts; its field (Settings → Claude) is ClaudeKeyField.svelte. */
import { isRecord } from '@agoldenhub/types';
import { callRecord } from '#lib/bridge.js';
import { claudeKey, hostKeepsKey } from './key.svelte.js';

/** a Messages API request, as it is sent */
type ClaudeRequest = Record<string, unknown>;

type ContentBlock =
	| { type: 'text'; text: string }
	| { type: 'tool_use'; input: Record<string, unknown> }
	| { type: 'other' };

/** the part of a Messages API answer that is used here */
interface ClaudeAnswer {
	content: ContentBlock[];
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

const ready = (): boolean => claudeKey.has;

/** what the Messages API answered: its HTTP status and its JSON (null when it sent none) */
interface Reply {
	status: number;
	answer: unknown;
}

/** the desktop app sends it, with the key only it holds */
async function askThroughHost(request: ClaudeRequest): Promise<Reply> {
	const reply = await callRecord('claude', { request });
	return { status: typeof reply.status === 'number' ? reply.status : 0, answer: reply.answer };
}

/** Android and a plain browser: sent from here, with the key in localStorage */
async function askDirectly(request: ClaudeRequest): Promise<Reply> {
	let response: Response;
	try {
		response = await fetch('https://api.anthropic.com/v1/messages', {
			method: 'POST',
			body: JSON.stringify(request),
			headers: {
				'content-type': 'application/json',
				'x-api-key': claudeKey.value,
				'anthropic-version': '2023-06-01',
				'anthropic-dangerous-direct-browser-access': 'true'
			}
		});
	} catch {
		throw new Error("Couldn't reach Claude. Check the internet connection.");
	}
	return { status: response.status, answer: await response.json().catch(() => null) };
}

async function ask(app: string, request: ClaudeRequest): Promise<ClaudeAnswer> {
	if (!claudeKey.has) throw new Error('Add your Claude API key first (Settings → Claude).');
	const { status, answer } = await (hostKeepsKey() ? askThroughHost : askDirectly)(request);
	if (status === 401)
		throw new Error("That Claude API key isn't accepted. Check it in Settings → Claude.");
	if (status === 429 || status === 529)
		throw new Error('Claude is busy right now. Try again in a minute.');
	if (status < 200 || status > 299)
		throw new Error(errorReason(answer) || `Claude couldn't answer (${status}).`);
	return parseAnswer(answer);
}

const replyText = (answer: ClaudeAnswer): string =>
	answer.content
		.map((block) => (block.type === 'text' ? block.text : ''))
		.join('')
		.trim();

const toolInput = (answer: ClaudeAnswer): Record<string, unknown> => {
	for (const block of answer.content) if (block.type === 'tool_use') return block.input;
	throw new Error("Claude's answer couldn't be read.");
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

export const claude = { ready, ask, replyText, toolInput, markdownToHtml };
