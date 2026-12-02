// The timer's wiring of the shared transport (its behaviour is tested in packages/page/tests/bridge.test.ts).
import { afterEach, expect, test, vi } from 'vitest';
import { call, onCallDone } from '#lib/bridge.js';

afterEach(() => {
	delete window.HUBW;
	delete window.HUBA;
});

test('a plain browser: every call fails, saying where to open it', async () => {
	await expect(call('x')).rejects.toThrow('Open this inside the aGoldenTimer app.');
});

test('the desktop app is window.HUBW', async () => {
	window.HUBW = { call: vi.fn(() => Promise.resolve({ ok: true })) };
	expect(await call('x')).toEqual({ ok: true });
});

test('the Android app is window.HUBA, answering through onCallDone', async () => {
	const androidCall = vi.fn<(name: string, args: string, id: number) => void>();
	window.HUBA = { call: androidCall };
	const pending = call('x');
	onCallDone(androidCall.mock.calls[0]?.[2] ?? -1, true, '{"ok":true}');
	expect(await pending).toEqual({ ok: true });
});
