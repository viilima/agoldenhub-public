import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ClaudeError, type ClaudeTransport, claude } from '../src/claude.js';
import { ClaudeKey, localKeyStore } from '../src/claude-key.svelte.js';

const claudeKey = new ClaudeKey(localKeyStore('test.claude.key'));
const client = claude({ key: claudeKey });

const plain = (text: string) => ({ bold: false, text });
const bold = (text: string) => ({ bold: true, text });

describe('claude.markdownToHtml', () => {
	test('plain lines become paragraphs; blank lines vanish', () => {
		expect(client.markdownToHtml('One\n\n  \nTwo')).toEqual([
			{ kind: 'p', parts: [plain('One')] },
			{ kind: 'p', parts: [plain('Two')] }
		]);
	});

	test('**bold** pieces are told apart, anywhere in the line', () => {
		expect(client.markdownToHtml('**New:** faster **start** now')).toEqual([
			{ kind: 'p', parts: [bold('New:'), plain(' faster '), bold('start'), plain(' now')] }
		]);
	});

	test('an unclosed ** stays as text', () => {
		expect(client.markdownToHtml('a **b')).toEqual([{ kind: 'p', parts: [plain('a **b')] }]);
	});

	test('consecutive bullets (-, *, •, indented) make one list', () => {
		expect(client.markdownToHtml('- one\n* **two**\n  • three')).toEqual([
			{ kind: 'ul', items: [[plain('one')], [bold('two')], [plain('three')]] }
		]);
	});

	test('anything between bullets starts a new list', () => {
		const blocks = client.markdownToHtml('- a\n\n- b\ntext\n- c');
		expect(blocks.map((block) => block.kind)).toEqual(['ul', 'ul', 'p', 'ul']);
	});

	test('# to #### headings become h4; more #s or no space are text', () => {
		expect(client.markdownToHtml('# Big\n#### Small\n##### Five\n#NoSpace')).toEqual([
			{ kind: 'h4', parts: [plain('Big')] },
			{ kind: 'h4', parts: [plain('Small')] },
			{ kind: 'p', parts: [plain('##### Five')] },
			{ kind: 'p', parts: [plain('#NoSpace')] }
		]);
	});

	test('a dash without a space is not a bullet', () => {
		expect(client.markdownToHtml('-5 degrees')).toEqual([
			{ kind: 'p', parts: [plain('-5 degrees')] }
		]);
	});

	test('markup stays text (nothing turns into HTML)', () => {
		expect(client.markdownToHtml('<img src=x onerror=alert(1)>')).toEqual([
			{ kind: 'p', parts: [plain('<img src=x onerror=alert(1)>')] }
		]);
	});

	test('empty input: no blocks', () => {
		expect(client.markdownToHtml('')).toEqual([]);
	});
});

describe('claude.replyText and client.toolInput', () => {
	test('text joins the text blocks, trimmed, skipping the rest', () => {
		expect(
			client.replyText({
				content: [
					{ type: 'text', text: '  Hello' },
					{ type: 'tool_use', input: {} },
					{ type: 'text', text: ' world ' }
				]
			})
		).toBe('Hello world');
		expect(client.replyText({ content: [] })).toBe('');
	});

	test('tool gives the first tool input, or throws', () => {
		expect(
			client.toolInput({
				content: [
					{ type: 'text', text: 'x' },
					{ type: 'tool_use', input: { a: 1 } },
					{ type: 'tool_use', input: { a: 2 } }
				]
			})
		).toEqual({ a: 1 });
		expect(() => client.toolInput({ content: [{ type: 'text', text: 'x' }] })).toThrow(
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
		expect(client.ready()).toBe(true);
		void claudeKey.save('');
		expect(client.ready()).toBe(false);
	});

	test('without a key it throws before asking anything', async () => {
		void claudeKey.save('   ');
		await expect(client.ask('app', {})).rejects.toThrow('Add your Claude API key first');
		expect(fetchMock).not.toHaveBeenCalled();
	});

	test('sends the request with the key to the Messages API', async () => {
		respond(200, { content: [] });
		await client.ask('app', { model: 'm', max_tokens: 5 });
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
		const body = {
			content: [
				{ type: 'text', text: 'hi' },
				{ type: 'tool_use', input: { a: 1 } },
				{ type: 'tool_use', input: 'nope' },
				{ type: 'text', text: 3 },
				{ type: 'thinking' },
				null
			]
		};
		respond(200, body);
		expect(await client.ask('app', {})).toEqual({
			raw: body,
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
		expect(await client.ask('app', {})).toEqual({ content: [], raw: null });
	});

	test('no connection', async () => {
		fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
		await expect(client.ask('app', {})).rejects.toThrow("Couldn't reach Claude.");
	});

	test.each([
		[401, "That Claude API key isn't accepted."],
		[429, 'Claude is busy right now.'],
		[529, 'Claude is busy right now.']
	])('status %d', async (status, message) => {
		respond(status, { error: { message: 'raw' } });
		await expect(client.ask('app', {})).rejects.toThrow(message);
	});

	test.each([
		[{ error: { message: 'max_tokens too big' } }, 'max_tokens too big'],
		[{ error: 'plain reason' }, 'plain reason'],
		[{ error: { type: 'x' } }, "Claude couldn't answer (400)."],
		['<html>', "Claude couldn't answer (400)."]
	])('other errors: the reason given (%j)', async (body, message) => {
		respond(400, body);
		await expect(client.ask('app', {})).rejects.toThrow(message);
	});
});

describe('error codes, for an app’s own words', () => {
	const failing = (transport: ClaudeTransport, key = 'sk-x') =>
		claude({ key: { value: key }, transport });
	const status = (n: number, body: unknown = null) =>
		failing(() => Promise.resolve({ status: n, body }));
	/** what ask() threw, with its code and the API's reason */
	const thrown = async (ai: ReturnType<typeof claude>) => {
		const error: unknown = await ai.ask('app', {}).catch((e: unknown) => e);
		return error instanceof ClaudeError ? { code: error.code, reason: error.reason } : error;
	};

	test.each([
		['no key', failing(() => Promise.resolve({ status: 200, body: null }), ''), 'no-key'],
		['no connection', failing(() => Promise.reject(new Error('gone'))), 'offline'],
		['401', status(401), 'bad-key'],
		['429', status(429), 'busy'],
		['529', status(529), 'busy'],
		['500', status(500), 'http:500']
	])('%s: %s', async (_what, ai, code) => {
		expect(await thrown(ai)).toEqual({ code, reason: '' });
	});

	test('another status keeps the API’s own reason', async () => {
		expect(await thrown(status(400, { error: { message: 'max_tokens too big' } }))).toEqual({
			code: 'http:400',
			reason: 'max_tokens too big'
		});
	});

	test('a tool input that isn’t there: unreadable', () => {
		const ai = failing(() => Promise.resolve({ status: 200, body: null }));
		let code = '';
		try {
			ai.toolInput({ content: [] });
		} catch (e) {
			if (e instanceof ClaudeError) code = e.code;
		}
		expect(code).toBe('unreadable');
	});
});

describe('a transport of the app’s own (its host sends the request)', () => {
	const key = { value: 'sk-host' };

	test('gets the same request, and its answer is read the same way', async () => {
		const transport = vi.fn<ClaudeTransport>(() =>
			Promise.resolve({ status: 200, body: { content: [{ type: 'text', text: ' hi ' }] } })
		);
		const viaHost = claude({ key, transport });
		const answer = await viaHost.ask('app', { model: 'm' });
		expect(viaHost.replyText(answer)).toBe('hi');
		expect(transport).toHaveBeenCalledExactlyOnceWith({
			url: 'https://api.anthropic.com/v1/messages',
			body: JSON.stringify({ model: 'm' }),
			headers: expect.objectContaining({ 'x-api-key': 'sk-host' }) as Record<string, string>
		});
	});

	test('the answer as it came is kept, for what the blocks leave out (citations, a paused turn)', async () => {
		const body = {
			stop_reason: 'pause_turn',
			content: [{ type: 'text', text: 'x', citations: [{ url: 'https://a.example/' }] }]
		};
		const viaHost = claude({ key, transport: () => Promise.resolve({ status: 200, body }) });
		expect((await viaHost.ask('app', {})).raw).toBe(body);
	});

	test('a transport that fails: no connection', async () => {
		const viaHost = claude({ key, transport: () => Promise.reject(new Error('host gone')) });
		await expect(viaHost.ask('app', {})).rejects.toThrow("Couldn't reach Claude.");
	});

	test('its error statuses read like fetch’s', async () => {
		const viaHost = claude({
			key,
			transport: () => Promise.resolve({ status: 500, body: null })
		});
		await expect(viaHost.ask('app', {})).rejects.toThrow("Claude couldn't answer (500).");
	});
});
