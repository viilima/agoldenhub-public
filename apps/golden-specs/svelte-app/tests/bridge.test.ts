import { afterEach, expect, test, vi } from 'vitest';
import { call, hasHost, NO_HOST, onCallDone } from '#lib/bridge.js';

afterEach(() => {
	delete window.HUBW;
	delete window.HUBA;
});

test('a plain browser has no host; a call says to open the app', async () => {
	expect(hasHost()).toBe(false);
	await expect(call('info')).rejects.toThrow(NO_HOST);
});

test('the desktop app answers through HUBW', async () => {
	const c = vi.fn(() => Promise.resolve({ version: '1.6.0' }));
	window.HUBW = { call: c };
	expect(hasHost()).toBe(true);
	expect(await call('info')).toEqual({ version: '1.6.0' });
	expect(c).toHaveBeenCalledWith('info', {});
});

test('the Android app answers later through onCallDone with the same id', async () => {
	let id = -1;
	window.HUBA = {
		call: (_name: string, _args: string, n: number) => {
			id = n;
		}
	};
	const answer = call('scan');
	onCallDone(id, true, JSON.stringify({ ok: 1 }));
	expect(await answer).toEqual({ ok: 1 });
});
