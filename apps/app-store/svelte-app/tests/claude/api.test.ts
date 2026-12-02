import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { claude } from '#lib/claude/api.js';
import { claudeKey } from '#lib/claude/key.svelte.js';

const plain = (text: string) => ({ bold: false, text });
const bold = (text: string) => ({ bold: true, text });

describe('claude.markdownToHtml', () => {
	test('plain lines become paragraphs; blank lines vanish', () => {
		expect(claude.markdownToHtml('One\n\n  \nTwo')).toEqual([
			{ kind: 'p', parts: [plain('One')] },
			{ kind: 'p', parts: [plain('Two')] }
		]);
	});

	test('**bold** pieces are told apart, anywhere in the line', () => {
		expect(claude.markdownToHtml('**New:** faster **start** now')).toEqual([
			{ kind: 'p', parts: [bold('New:'), plain(' faster '), bold('start'), plain(' now')] }
		]);
	});

	test('an unclosed ** stays as text', () => {
		expect(claude.markdownToHtml('a **b')).toEqual([{ kind: 'p', parts: [plain('a **b')] }]);
	});

	test('consecutive bullets (-, *, •, indented) make one list', () => {
		expect(claude.markdownToHtml('- one\n* **two**\n  • three')).toEqual([
			{ kind: 'ul', items: [[plain('one')], [bold('two')], [plain('three')]] }
		]);
	});

	test('anything between bullets starts a new list', () => {
		const blocks = claude.markdownToHtml('- a\n\n- b\ntext\n- c');
		expect(blocks.map((block) => block.kind)).toEqual(['ul', 'ul', 'p', 'ul']);
	});

	test('# to #### headings become h4; more #s or no space are text', () => {
		expect(claude.markdownToHtml('# Big\n#### Small\n##### Five\n#NoSpace')).toEqual([
			{ kind: 'h4', parts: [plain('Big')] },
			{ kind: 'h4', parts: [plain('Small')] },
			{ kind: 'p', parts: [plain('##### Five')] },
			{ kind: 'p', parts: [plain('#NoSpace')] }
		]);
	});

	test('a dash without a space is not a bullet', () => {
		expect(claude.markdownToHtml('-5 degrees')).toEqual([
			{ kind: 'p', parts: [plain('-5 degrees')] }
		]);
	});

	test('markup stays text (nothing turns into HTML)', () => {
		expect(claude.markdownToHtml('<img src=x onerror=alert(1)>')).toEqual([
			{ kind: 'p', parts: [plain('<img src=x onerror=alert(1)>')] }
		]);
	});

	test('empty input: no blocks', () => {
		expect(claude.markdownToHtml('')).toEqual([]);
	});
});

describe('claude.replyText and claude.toolInput', () => {
	test('text joins the text blocks, trimmed, skipping the rest', () => {
		expect(
			claude.replyText({
				content: [
					{ type: 'text', text: '  Hello' },
					{ type: 'tool_use', input: {} },
					{ type: 'text', text: ' world ' }
				]
			})
		).toBe('Hello world');
		expect(claude.replyText({ content: [] })).toBe('');
	});

	test('tool gives the first tool input, or throws', () => {
		expect(
			claude.toolInput({
				content: [
					{ type: 'text', text: 'x' },
					{ type: 'tool_use', input: { a: 1 } },
					{ type: 'tool_use', input: { a: 2 } }
				]
			})
		).toEqual({ a: 1 });
		expect(() => claude.toolInput({ content: [{ type: 'text', text: 'x' }] })).toThrow(
			"Claude's answer couldn't be read."
		);
	});
});

describe('claude.ask', () => {
	const fetchMock = vi.fn<typeof fetch>();
	const respond = (status: number, body: unknown): void => {
		fetchMock.mockResolvedValueOnce(
			new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })
		);
	};

	beforeEach(() => {
		localStorage.clear();
		fetchMock.mockReset();
		vi.stubGlobal('fetch', fetchMock);
		void claudeKey.save('sk-test');
	});
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test('ready follows the key', () => {
		expect(claude.ready()).toBe(true);
		void claudeKey.save('');
		expect(claude.ready()).toBe(false);
	});

	test('without a key it throws before asking anything', async () => {
		void claudeKey.save('   ');
		await expect(claude.ask('app', {})).rejects.toThrow('Add your Claude API key first');
		expect(fetchMock).not.toHaveBeenCalled();
	});

	test('sends the request with the key to the Messages API', async () => {
		respond(200, { content: [] });
		await claude.ask('app', { model: 'm', max_tokens: 5 });
		const [url, init] = fetchMock.mock.calls[0] ?? [];
		expect(url).toBe('https://api.anthropic.com/v1/messages');
		expect(init?.method).toBe('POST');
		expect(init?.body).toBe(JSON.stringify({ model: 'm', max_tokens: 5 }));
		expect(init?.headers).toMatchObject({
			'x-api-key': 'sk-test',
			'anthropic-version': '2023-06-01',
			'content-type': 'application/json'
		});
	});

	test('reads text and tool_use blocks; unknown or malformed blocks are "other"', async () => {
		respond(200, {
			content: [
				{ type: 'text', text: 'hi' },
				{ type: 'tool_use', input: { a: 1 } },
				{ type: 'tool_use', input: 'nope' },
				{ type: 'text', text: 3 },
				{ type: 'thinking' },
				null
			]
		});
		expect(await claude.ask('app', {})).toEqual({
			content: [
				{ type: 'text', text: 'hi' },
				{ type: 'tool_use', input: { a: 1 } },
				{ type: 'tool_use', input: {} },
				{ type: 'other' },
				{ type: 'other' },
				{ type: 'other' }
			]
		});
	});

	test('an OK answer that is not JSON has no content', async () => {
		respond(200, 'not json');
		expect(await claude.ask('app', {})).toEqual({ content: [] });
	});

	test('no connection', async () => {
		fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
		await expect(claude.ask('app', {})).rejects.toThrow("Couldn't reach Claude.");
	});

	test.each([
		[401, "That Claude API key isn't accepted."],
		[429, 'Claude is busy right now.'],
		[529, 'Claude is busy right now.']
	])('status %d', async (status, message) => {
		respond(status, { error: { message: 'raw' } });
		await expect(claude.ask('app', {})).rejects.toThrow(message);
	});

	test.each([
		[{ error: { message: 'max_tokens too big' } }, 'max_tokens too big'],
		[{ error: 'plain reason' }, 'plain reason'],
		[{ error: { type: 'x' } }, "Claude couldn't answer (400)."],
		['<html>', "Claude couldn't answer (400)."]
	])('other errors: the reason given (%j)', async (body, message) => {
		respond(400, body);
		await expect(claude.ask('app', {})).rejects.toThrow(message);
	});
});

describe('claude.ask under the desktop app (it keeps the key and sends the request)', () => {
	const hostCall = vi.fn<(name: string, args: Record<string, unknown>) => Promise<unknown>>();
	const fetchMock = vi.fn<typeof fetch>();
	beforeEach(() => {
		hostCall.mockReset();
		fetchMock.mockReset();
		vi.stubGlobal('fetch', fetchMock);
		window.HUBW = { call: hostCall };
		claudeKey.has = true;
	});
	afterEach(() => {
		delete window.HUBW;
		claudeKey.has = false;
		vi.unstubAllGlobals();
	});

	test('the request goes through the claude call, never fetch, and its answer is read the same way', async () => {
		hostCall.mockResolvedValueOnce({
			status: 200,
			answer: { content: [{ type: 'text', text: 'hi' }] }
		});
		const answer = await claude.ask('app', { model: 'm' });
		expect(hostCall).toHaveBeenCalledWith('claude', { request: { model: 'm' } });
		expect(fetchMock).not.toHaveBeenCalled();
		expect(claude.replyText(answer)).toBe('hi');
	});

	test('the host’s statuses give the same readable errors', async () => {
		hostCall.mockResolvedValueOnce({ status: 401, answer: null });
		await expect(claude.ask('app', {})).rejects.toThrow("That Claude API key isn't accepted");
		hostCall.mockResolvedValueOnce({ status: 529, answer: null });
		await expect(claude.ask('app', {})).rejects.toThrow('Claude is busy');
	});

	test('a host error (no key, no connection) comes through as it is', async () => {
		hostCall.mockResolvedValueOnce({
			error: "Couldn't reach Claude. Check the internet connection."
		});
		await expect(claude.ask('app', {})).rejects.toThrow("Couldn't reach Claude");
	});
});
