import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const scrollTo = vi.fn();

const load = async () => await import('#lib/state/ui.svelte.js');

beforeEach(() => {
	vi.resetModules();
	scrollTo.mockReset();
	vi.stubGlobal('scrollTo', scrollTo);
});
afterEach(() => {
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

test('Make first', async () => {
	const { tabs } = await load();
	expect(tabs.current).toBe('make');
});

test('Settings opens scrolled to the top; Make keeps its place', async () => {
	const { tabs } = await load();
	tabs.show('set');
	expect(tabs.current).toBe('set');
	expect(scrollTo).toHaveBeenCalledWith(0, 0);
	scrollTo.mockReset();
	tabs.show('make');
	expect(tabs.current).toBe('make');
	expect(scrollTo).not.toHaveBeenCalled();
});

test('the toast shows a message, then goes by itself', async () => {
	vi.useFakeTimers();
	const { toast } = await load();
	expect(toast.shown).toBe(false);
	toast.show('Code copied');
	expect(toast.shown).toBe(true);
	expect(toast.message).toBe('Code copied');
	await vi.advanceTimersByTimeAsync(10_000);
	expect(toast.shown).toBe(false);
});
