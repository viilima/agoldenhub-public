import { expect, test, vi } from 'vitest';
import { tabs } from '#lib/state/index.js';

test('Settings opens at its top; Specs keeps its place', () => {
	const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
	tabs.show('set');
	expect(tabs.current).toBe('set');
	expect(scroll).toHaveBeenCalledWith(0, 0);
	scroll.mockClear();
	tabs.show('main');
	expect(scroll).not.toHaveBeenCalled();
});
