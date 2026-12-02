// The hub's own wiring of the shared transport (its behaviour is tested in packages/page/tests/bridge.test.ts).
import { afterEach, expect, test, vi } from 'vitest';
import { call, onCallDone } from '#lib/components/hub/bridge.js';

afterEach(() => {
	delete window.HUBW;
	delete window.HUBA;
});

test('a plain browser: every call fails, saying where to open it', async () => {
	await expect(call('status')).rejects.toThrow('Open this inside the aGoldenHub app.');
});

test('the desktop app is window.HUBW', async () => {
	window.HUBW = { call: vi.fn(() => Promise.resolve({ apps: [] })) };
	expect(await call('status')).toEqual({ apps: [] });
});

test('the Android app is window.HUBA, answering through onCallDone', async () => {
	const androidCall = vi.fn<(name: string, args: string, id: number) => void>();
	window.HUBA = { call: androidCall };
	const pending = call('status');
	onCallDone(androidCall.mock.calls[0]?.[2] ?? -1, true, '{"apps":[]}');
	expect(await pending).toEqual({ apps: [] });
});
