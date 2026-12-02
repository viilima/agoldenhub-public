import { beforeEach, expect, test, vi } from 'vitest';

const load = async () => await import('../src/language.js');

beforeEach(() => {
	document.documentElement.lang = '';
	vi.resetModules();
});

test('isFrench follows the page’s language', async () => {
	expect((await load()).isFrench).toBe(false);
	vi.resetModules();
	document.documentElement.lang = 'fr-CA';
	expect((await load()).isFrench).toBe(true);
	vi.resetModules();
	document.documentElement.lang = 'FR';
	expect((await load()).isFrench).toBe(true);
});
