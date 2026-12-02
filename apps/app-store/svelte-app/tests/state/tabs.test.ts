import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { tabs } from '#lib/state/tabs.svelte.js';

const scrollTo = vi.fn();
beforeEach(() => {
	scrollTo.mockReset();
	vi.stubGlobal('scrollTo', scrollTo);
});
afterEach(() => {
	vi.unstubAllGlobals();
});

test('Apps first', () => {
	expect(tabs.current).toBe('apps');
});

test('Settings opens scrolled to the top; Apps keeps its place', () => {
	tabs.show('set');
	expect(tabs.current).toBe('set');
	expect(scrollTo).toHaveBeenCalledWith(0, 0);
	scrollTo.mockReset();
	tabs.show('apps');
	expect(tabs.current).toBe('apps');
	expect(scrollTo).not.toHaveBeenCalled();
});
