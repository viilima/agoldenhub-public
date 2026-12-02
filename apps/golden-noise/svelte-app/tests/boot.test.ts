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

test('loading boot puts the language on screen on <html lang>', async () => {
	localStorage.setItem('ag-lang', 'fr');
	await import('#lib/boot.js');
	expect(document.documentElement.lang).toBe('fr');
});
