import type * as Testing from '@testing-library/svelte';
import { screen } from '@testing-library/svelte';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

// each test loads a fresh page (vi.resetModules), Svelte and Testing Library included, so they share one Svelte
let fireEvent: typeof Testing.fireEvent;
let unmount = (): void => undefined;

/** a fresh page on screen, the start setup already done */
const show = async () => {
	localStorage.setItem('ag-setup-done', '1');
	const testing = await import('@testing-library/svelte');
	fireEvent = testing.fireEvent;
	unmount = testing.cleanup;
	const { tabs } = await import('#lib/state/index.js');
	const { default: App } = await import('#lib/components/App.svelte');
	testing.render(App);
	return { tabs };
};
const tab = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
	vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => {
	unmount();
	delete window.HUBW;
	vi.unstubAllGlobals();
});

test('the screen shows the product name', async () => {
	await show();
	expect(screen.getByRole('heading', { name: 'aGoldenFinder' })).toBeInTheDocument();
});

test('Find is shown first; History and Settings switch the tab', async () => {
	const { tabs } = await show();
	expect(tab('Find')).toHaveAttribute('aria-pressed', 'true');
	await fireEvent.click(tab('History'));
	expect(tabs.current).toBe('hist');
	await fireEvent.click(tab('Settings'));
	expect(tabs.current).toBe('set');
	expect(
		screen.getByRole('checkbox', { name: 'Keep a history of my searches' })
	).toBeInTheDocument();
});

test('inside the app, the version the desktop app gives shows at the top', async () => {
	window.HUBW = {
		call: (name: string) => Promise.resolve(name === 'info' ? { version: '1.5.0' } : {})
	};
	await show();
	expect(await screen.findByText('v1.5')).toBeInTheDocument();
});
