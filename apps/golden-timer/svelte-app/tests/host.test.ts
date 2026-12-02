import { afterEach, expect, test } from 'vitest';
import { onCallDone } from '#lib/bridge.js';
import { installHostApi } from '#lib/host.js';

let stop: (() => void) | undefined;
afterEach(() => {
	stop?.();
	delete window.hubDone;
	delete window.agTextSize;
});

test('puts what the hosts call on window', () => {
	stop = installHostApi();
	expect(window.hubDone).toBe(onCallDone);
	expect(window.agTextSize?.key('0')).toBe(true);
});
