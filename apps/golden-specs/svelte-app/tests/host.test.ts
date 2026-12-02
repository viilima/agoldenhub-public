import { afterEach, expect, test } from 'vitest';
import { installHostApi } from '#lib/host.js';
import { tabs, updater } from '#lib/state/index.js';

let stop: () => void = () => {};
afterEach(() => {
	stop();
	tabs.current = 'main';
});

test('the host functions go on window', () => {
	stop = installHostApi();
	expect(typeof window.hubDone).toBe('function');
	expect(typeof window.agBack).toBe('function');
	window.updateProgress?.(40);
	expect(updater.message).toMatch(/40/);
});

test('Back on Settings goes to Specs; on Specs it lets Android leave', () => {
	stop = installHostApi();
	tabs.current = 'set';
	expect(window.agBack?.()).toBe(true);
	expect(tabs.current).toBe('main');
	expect(window.agBack?.()).toBe(false);
});
