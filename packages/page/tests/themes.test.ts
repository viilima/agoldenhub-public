import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { paintSavedTheme, savedTheme } from '../src/themes.js';

const systemLight = (light: boolean): void => {
	vi.stubGlobal('matchMedia', () => ({ matches: light }));
};

beforeEach(() => {
	localStorage.clear();
	document.documentElement.removeAttribute('data-agtheme');
});
afterEach(() => {
	vi.unstubAllGlobals();
});

test('a saved theme wins over the system', () => {
	localStorage.setItem('agolden-theme', 'amoled');
	systemLight(true);
	expect(savedTheme()).toBe('amoled');
});

test('nothing saved (or no theme by that name): Light if the system is light, else Dark', () => {
	localStorage.setItem('agolden-theme', 'sepia');
	systemLight(true);
	expect(savedTheme()).toBe('light');
	systemLight(false);
	expect(savedTheme()).toBe('dark');
});

test('no matchMedia at all: Dark', () => {
	expect(savedTheme()).toBe('dark');
});

test('paintSavedTheme puts it on <html>', () => {
	localStorage.setItem('agolden-theme', 'light');
	paintSavedTheme();
	expect(document.documentElement.getAttribute('data-agtheme')).toBe('light');
});
