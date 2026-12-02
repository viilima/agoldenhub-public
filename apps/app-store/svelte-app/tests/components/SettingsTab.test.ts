import { afterEach, beforeEach, expect, test, vi } from 'vitest';

// each test loads a fresh page (vi.resetModules), Svelte and Testing Library included, so the words are read again
let cleanup = (): void => undefined;

const show = async () => {
	const testing = await import('@testing-library/svelte');
	cleanup = testing.cleanup;
	const { tabs } = await import('#lib/state/index.js');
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
});

test('Settings starts with the Language card', async () => {
	const screen = await show();
	expect(screen.getByText('Language')).toBeInTheDocument();
	expect(screen.getByRole('button', { name: 'Run the start setup again' })).toBeInTheDocument();
});

test('in French (the picked language), the shared cards are in French', async () => {
	localStorage.setItem('ag-lang', 'fr');
	const screen = await show();
	expect(screen.getByText('Langue')).toBeInTheDocument();
	expect(screen.getByRole('button', { name: /^Français/ })).toBeInTheDocument();
	expect(
		screen.getByRole('button', { name: 'Refaire la configuration de départ' })
	).toBeInTheDocument();
});
