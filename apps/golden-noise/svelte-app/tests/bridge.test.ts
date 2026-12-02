import { afterEach, expect, test, vi } from 'vitest';
import { call, hasHost, NO_HOST, onCallDone } from '#lib/bridge.js';

afterEach(() => {
	delete window.HUBW;
	delete window.HUBA;
});

test('a plain browser has no host: calls fail with a sentence', async () => {
	expect(hasHost()).toBe(false);
	await expect(call('info')).rejects.toThrow(NO_HOST);
});

test('the desktop app answers through HUBW', async () => {
	const desktop = vi.fn(() => Promise.resolve({ version: '1.6.0' }));
	window.HUBW = { call: desktop };
	expect(hasHost()).toBe(true);
	expect(await call('info')).toEqual({ version: '1.6.0' });
	expect(desktop).toHaveBeenCalledWith('info', {});
});

test('the Android app answers later, through hubDone', async () => {
	let asked: [string, string, number] | undefined;
	window.HUBA = {
		call: (name, args, id) => {
			asked = [name, args, id];
		}
	};
	const answer = call('saveFlush', { times: 3 });
	expect(asked?.slice(0, 2)).toEqual(['saveFlush', '{"times":3}']);
	onCallDone(asked?.[2] ?? 0, true, '{"ok":true}');
	expect(await answer).toEqual({ ok: true });
});
