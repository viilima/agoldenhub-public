import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const APPS = [
	{ icon: '⏱', title: 'aGoldenTimer', line: 'Timers' },
	{ icon: '🌊', title: 'aGoldenNoise', line: 'Noise' }
];

// a fresh page for each test (the bar's switch is module state)
let cleanup = (): void => undefined;
let open = vi.fn();

const show = async (component: 'HubCard' | 'HubBar') => {
	const testing = await import('@testing-library/svelte');
	cleanup = testing.cleanup;
	const { default: Component } =
		component === 'HubCard'
			? await import('../src/HubCard.svelte')
			: await import('../src/HubBar.svelte');
	testing.render(Component, { apps: APPS });
	const { default: userEvent } = await import('@testing-library/user-event');
	return { screen: testing.screen, userEvent };
};

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
	open = vi.fn();
	vi.stubGlobal('open', open);
	vi.stubGlobal('matchMedia', () => ({ matches: true }));
});
afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

test('the card offers aGoldenHub and opens its page outside the app', async () => {
	const { screen, userEvent } = await show('HubCard');
	await userEvent.click(screen.getByRole('button', { name: 'Get aGoldenHub' }));
	expect(open).toHaveBeenCalledWith(
		'https://github.com/SirGoldenTaco/agoldenhub-public',
		'_blank',
		'noopener'
	);
});

test('the bar is off at first; its switch turns it on and is kept', async () => {
	const { screen, userEvent } = await show('HubCard');
	const toggle = screen.getByRole('checkbox', { name: /aGoldenHub bar/ });
	expect(toggle).not.toBeChecked();
	await userEvent.click(toggle);
	expect(localStorage.getItem('ag-hubbar')).toBe('1');
});

test('the bar shows only while it is on, and its ✕ turns it off', async () => {
	localStorage.setItem('ag-hubbar', '1');
	const { screen, userEvent } = await show('HubBar');
	expect(screen.getByRole('complementary', { name: 'More aGolden apps' })).toBeInTheDocument();
	await userEvent.click(screen.getByRole('button', { name: /Hide the bar/ }));
	expect(screen.queryByRole('complementary')).toBeNull();
	expect(localStorage.getItem('ag-hubbar')).toBe('0');
});

test('the card shows one of the apps it is given', async () => {
	const { screen } = await show('HubCard');
	expect(screen.getByText(/aGoldenTimer|aGoldenNoise/)).toBeInTheDocument();
});

test('French words when asked, the same keys as English', async () => {
	const { hubTexts } = await import('../src/hub-texts.js');
	expect(hubTexts(true).get).toBe('Obtenir aGoldenHub');
	expect(Object.keys(hubTexts(true))).toEqual(Object.keys(hubTexts(false)));
});

test('with the bar off nothing shows', async () => {
	const { screen } = await show('HubBar');
	expect(screen.queryByRole('complementary')).toBeNull();
});
