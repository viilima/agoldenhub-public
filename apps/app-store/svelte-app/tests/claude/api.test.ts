// The hub's Claude (its claude.ask in general is tested in packages/page/tests/claude.test.ts): under the desktop app,
// the request goes through the app, which keeps the key.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { claude, claudeKey } from '#lib/claude/index.js';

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
