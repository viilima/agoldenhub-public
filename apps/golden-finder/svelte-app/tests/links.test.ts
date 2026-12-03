import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { copyLink, openUrl } from '#lib/links.js';
import { toast } from '#lib/state/index.js';

beforeEach(() => {
	toast.message = '';
});
afterEach(() => {
	delete window.HUBW;
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

test('inside the app, Open and Link go through the desktop app', async () => {
	const call = vi.fn(() => Promise.resolve({}));
	window.HUBW = { call };
	await openUrl('https://example.com/p');
	await copyLink('https://example.com/a.jpg');
	expect(call.mock.calls).toEqual([
		['openUrl', { url: 'https://example.com/p' }],
		['copyText', { text: 'https://example.com/a.jpg' }]
	]);
	expect(toast.message).toBe('Link copied.');
});

test('in a plain browser, Open opens a new tab', async () => {
	const open = vi.spyOn(window, 'open').mockReturnValue(null);
	await openUrl('https://example.com/p');
	expect(open).toHaveBeenCalledWith('https://example.com/p', '_blank', 'noopener');
});

test('a copy that fails says so', async () => {
	window.HUBW = { call: () => Promise.resolve({ error: 'write' }) };
	await copyLink('https://example.com/a.jpg');
	expect(toast.message).toBe("The link couldn't be copied.");
});
