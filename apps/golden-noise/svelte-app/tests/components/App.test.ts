import type * as Testing from '@testing-library/svelte';
import { screen } from '@testing-library/svelte';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

// each test loads a fresh page (vi.resetModules), Svelte and Testing Library included, so they share one Svelte
let fireEvent: typeof Testing.fireEvent;
let unmount = (): void => undefined;

/** a fresh page on screen, the start setup already done unless asked */
const show = async ({ setupDone = true } = {}) => {
	if (setupDone) localStorage.setItem('ag-setup-done', '1');
	const testing = await import('@testing-library/svelte');
	fireEvent = testing.fireEvent;
	unmount = testing.cleanup;
	const { tabs } = await import('#lib/state/index.js');
	const { default: App } = await import('#lib/components/App.svelte');
	testing.render(App);
	return { tabs };
};

const tab = (name: string) => screen.getByRole('button', { name });
/** the Sound card, on the Make tab */
const makeShown = () => screen.queryByRole('heading', { name: 'Sound Brown' });
/** the start setup card, on the Settings tab */
const settingsShown = () => screen.queryByRole('button', { name: 'Run the start setup again' });

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
	vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => {
	unmount();
	vi.unstubAllGlobals();
});

test('a held setting saved past its speaker’s safe line opens inside it', async () => {
	localStorage.setItem(
		'agn.s',
		JSON.stringify({
			p: { bass: 12 },
			spk: [{ id: 'desk', name: 'Desk', low_hz: 80, woofer_in: 3 }],
			spkOn: 'desk',
			spkLock: { bass: true }
		})
	);
	await show();
	const { sound } = await import('#lib/state/index.js');
	expect(sound.params.bass).toBe(3);
});

test('the screen shows the product name', async () => {
	await show();
	expect(document.querySelector('.name-bar')).toHaveTextContent('aGoldenNoise');
});

test('Make is shown first, Settings hidden', async () => {
	await show();
	expect(tab('Make')).toHaveAttribute('aria-pressed', 'true');
	expect(tab('Settings')).toHaveAttribute('aria-pressed', 'false');
	expect(makeShown()).toBeInTheDocument();
	expect(settingsShown()).not.toBeInTheDocument();
});

test('the Settings tab shows Settings and hides Make; the Make tab brings it back', async () => {
	const { tabs } = await show();
	await fireEvent.click(tab('Settings'));
	expect(tabs.current).toBe('set');
	expect(tab('Settings')).toHaveAttribute('aria-pressed', 'true');
	expect(makeShown()).not.toBeInTheDocument();
	expect(settingsShown()).toBeInTheDocument();
	await fireEvent.click(tab('Make'));
	expect(tabs.current).toBe('make');
	expect(makeShown()).toBeInTheDocument();
	expect(settingsShown()).not.toBeInTheDocument();
});

test('Android’s Back key from Settings returns to Make, then lets the phone leave', async () => {
	await show();
	await fireEvent.click(tab('Settings'));
	expect(window.agBack?.()).toBe(true);
	// 5 s: the whole repository's tests run at once in CI and the root Vitest run, and Make takes a while to draw then
	await vi.waitFor(
		() => {
			expect(makeShown()).toBeInTheDocument();
		},
		{ timeout: 5000 }
	);
	expect(window.agBack?.()).toBe(false);
});

test('the very first time, the start setup opens by itself', async () => {
	await show({ setupDone: false });
	await vi.waitFor(
		() => {
			expect(screen.getByRole('dialog')).toBeInTheDocument();
		},
		{ timeout: 5000 }
	);
});
