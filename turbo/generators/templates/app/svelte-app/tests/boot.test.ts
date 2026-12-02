import { beforeEach, expect, test, vi } from 'vitest';

beforeEach(() => {
	localStorage.clear();
	document.documentElement.removeAttribute('data-agtheme');
	vi.resetModules();
});

test('loading boot puts the saved theme on <html> before anything shows', async () => {
	localStorage.setItem('agolden-theme', 'amoled');
	await import('#lib/boot.js');
	expect(document.documentElement.getAttribute('data-agtheme')).toBe('amoled');
});
