import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

// boot.ts runs once, when it is imported (first paint): each test imports a fresh copy
const boot = async (): Promise<void> => {
	await import('#lib/boot.js');
};
const html = document.documentElement;

/** the system's colour scheme, as matchMedia answers it */
function systemPrefers(scheme: 'light' | 'dark'): void {
	vi.stubGlobal(
		'matchMedia',
		vi.fn((query: string) =>
			Object.assign(new EventTarget(), { matches: query === `(prefers-color-scheme: ${scheme})` })
		)
	);
}

beforeEach(() => {
	vi.resetModules();
	localStorage.clear();
	html.removeAttribute('data-agtheme');
	html.classList.remove('agsu-wait');
	systemPrefers('dark');
});
afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('the theme on <html> before anything paints', () => {
	test.each(['dark', 'light', 'amoled'])('the saved %s', async (saved) => {
		localStorage.setItem('agolden-theme', saved);
		systemPrefers('light');
		await boot();
		expect(html.getAttribute('data-agtheme')).toBe(saved);
	});

	test.each([
		['light', 'light'],
		['dark', 'dark']
	] as const)('nothing saved, the system is %s: %s', async (scheme, expected) => {
		systemPrefers(scheme);
		await boot();
		expect(html.getAttribute('data-agtheme')).toBe(expected);
	});

	test('a saved name that is not a theme follows the system', async () => {
		localStorage.setItem('agolden-theme', 'sepia');
		systemPrefers('light');
		await boot();
		expect(html.getAttribute('data-agtheme')).toBe('light');
	});

	test('storage that cannot be read follows the system, and nothing throws', async () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('blocked');
		});
		systemPrefers('light');
		await boot();
		expect(html.getAttribute('data-agtheme')).toBe('light');
		expect(html).not.toHaveClass('agsu-wait');
	});
});

describe('the start setup veil', () => {
	test('the first time, the page stays hidden until the setup is up', async () => {
		await boot();
		expect(html).toHaveClass('agsu-wait');
	});

	test('once the setup is done, the page shows at once', async () => {
		localStorage.setItem('ag-setup-done', '1');
		await boot();
		expect(html).not.toHaveClass('agsu-wait');
	});
});

test('the language on screen goes on <html lang> before anything paints', async () => {
	localStorage.setItem('ag-lang', 'fr');
	await boot();
	expect(html.lang).toBe('fr');
});
