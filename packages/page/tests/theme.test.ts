import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const load = async () => (await import('../src/theme.svelte.js')).theme;
const onPage = (): string | null => document.documentElement.getAttribute('data-agtheme');

beforeEach(() => {
	localStorage.clear();
	document.documentElement.removeAttribute('data-agtheme');
	vi.resetModules();
	vi.useFakeTimers();
});
afterEach(() => {
	delete window.agAndroid;
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

/** the system's light / dark setting, which the test can flip */
function stubSystem() {
	const system = Object.assign(new EventTarget(), { matches: false });
	vi.stubGlobal('matchMedia', () => system);
	return (light: boolean): void => {
		system.matches = light;
		system.dispatchEvent(Object.assign(new Event('change'), { matches: light }));
	};
}

test('starts with the theme boot put on the page, else Dark', async () => {
	expect((await load()).current).toBe('dark');
	vi.resetModules();
	document.documentElement.setAttribute('data-agtheme', 'amoled');
	expect((await load()).current).toBe('amoled');
	vi.resetModules();
	document.documentElement.setAttribute('data-agtheme', 'sepia');
	expect((await load()).current).toBe('dark');
});

test('set: shows, keeps and saves a known theme', async () => {
	const theme = await load();
	theme.set('light');
	expect(theme.current).toBe('light');
	expect(onPage()).toBe('light');
	expect(localStorage.getItem('agolden-theme')).toBe('light');
});

test('set ignores names that are no theme', async () => {
	const theme = await load();
	theme.set('light');
	theme.set('Sepia');
	theme.set('');
	expect(theme.current).toBe('light');
	expect(onPage()).toBe('light');
	expect(localStorage.getItem('agolden-theme')).toBe('light');
});

test('Android: the phone’s bars get the theme and background, at start and on each change', async () => {
	const paint = vi.fn();
	window.agAndroid = { theme: paint };
	document.body.style.backgroundColor = 'rgb(1, 2, 3)';
	const theme = await load();
	expect(paint).not.toHaveBeenCalled();
	vi.runAllTimers();
	expect(paint).toHaveBeenLastCalledWith('dark|rgb(1, 2, 3)');
	theme.set('amoled');
	vi.runAllTimers();
	expect(paint).toHaveBeenLastCalledWith('amoled|rgb(1, 2, 3)');
	expect(paint).toHaveBeenCalledTimes(2);
});

test('a phone bridge that throws does not break the change', async () => {
	window.agAndroid = {
		theme: () => {
			throw new Error('gone');
		}
	};
	const theme = await load();
	theme.set('light');
	expect(() => vi.runAllTimers()).not.toThrow();
	expect(theme.current).toBe('light');
});

test('no phone: no timer is started', async () => {
	const theme = await load();
	theme.set('light');
	expect(vi.getTimerCount()).toBe(0);
});

test('evaluated before the first paint: starts with the saved theme all the same', async () => {
	localStorage.setItem('agolden-theme', 'light');
	expect((await load()).current).toBe('light');
});

test('nothing saved: follows the system while the app runs', async () => {
	const flip = stubSystem();
	const theme = await load();
	flip(true);
	expect(theme.current).toBe('light');
	expect(onPage()).toBe('light');
	flip(false);
	expect(theme.current).toBe('dark');
	expect(onPage()).toBe('dark');
	expect(localStorage.getItem('agolden-theme')).toBeNull();
});

test('a saved choice stays when the system changes', async () => {
	const flip = stubSystem();
	const theme = await load();
	theme.set('amoled');
	flip(true);
	expect(theme.current).toBe('amoled');
	expect(onPage()).toBe('amoled');
});
