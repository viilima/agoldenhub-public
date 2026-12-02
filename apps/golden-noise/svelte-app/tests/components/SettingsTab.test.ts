import { afterEach, beforeEach, expect, test, vi } from 'vitest';

// each test loads a fresh page (vi.resetModules), Svelte and Testing Library included
let cleanup = (): void => undefined;

const show = async () => {
	const testing = await import('@testing-library/svelte');
	cleanup = testing.cleanup;
	const { tabs } = await import('#lib/state/index.js');
	vi.stubGlobal('scrollTo', vi.fn());
	tabs.show('set');
	const { default: SettingsTab } = await import('#lib/components/SettingsTab.svelte');
	testing.render(SettingsTab);
	return testing.screen;
};

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});
afterEach(() => {
	cleanup();
	delete window.HUBW;
	vi.unstubAllGlobals();
});

test('a plain browser shows no Updates card: it could check nothing', async () => {
	const screen = await show();
	expect(screen.queryByRole('button', { name: 'Check for updates' })).toBeNull();
	expect(screen.getByRole('checkbox', { name: /Keep the bass safe/ })).toBeInTheDocument();
});

test('inside the app, Settings has the Updates card', async () => {
	window.HUBW = { call: () => Promise.resolve({}) };
	const screen = await show();
	expect(screen.getByRole('button', { name: 'Check for updates' })).toBeInTheDocument();
});

test('Settings starts with the Language card, showing what is in use', async () => {
	const screen = await show();
	expect(screen.getByText('Language')).toBeInTheDocument();
	expect(
		screen.getByRole('button', { name: /^Same as the computer \(English\)/ })
	).toBeInTheDocument();
});

test('in French (the picked language), Settings shows French words', async () => {
	localStorage.setItem('ag-lang', 'fr');
	localStorage.setItem('ag-setup-done', '1');
	const screen = await show();
	expect(screen.getByText('Langue')).toBeInTheDocument();
	expect(screen.getByRole('button', { name: /^Français/ })).toBeInTheDocument();
	expect(screen.getByRole('checkbox', { name: /^Protéger les graves/ })).toBeInTheDocument();
	expect(
		screen.getByRole('button', { name: 'Refaire la configuration de départ' })
	).toBeInTheDocument();
});
