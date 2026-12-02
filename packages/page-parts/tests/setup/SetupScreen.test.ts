import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test } from 'vitest';
import SetupCard from '../../src/setup/SetupCard.svelte';
import SetupScreen from '../../src/setup/SetupScreen.svelte';
import { Walkthrough, type SettingsStep } from '../../src/setup/walkthrough.svelte.js';
import StepCard from '../fixtures/StepCard.svelte';

const STEPS: SettingsStep[] = [
	{ title: 'General', component: StepCard },
	{ title: 'Claude', component: StepCard },
	{ title: 'Display', component: StepCard }
];
let walkthrough: Walkthrough;

beforeEach(() => {
	localStorage.clear();
	document.title = 'aGoldenTest';
	walkthrough = new Walkthrough({ steps: () => STEPS });
});
afterEach(() => {
	walkthrough.close();
});

test('welcome with the page title, each card without its heading, then "All set"', async () => {
	walkthrough.start();
	render(SetupScreen, { props: { walkthrough } });
	expect(screen.getByRole('dialog', { name: 'Start setup' })).toBeInTheDocument();
	expect(screen.getByRole('heading', { name: 'Welcome to aGoldenTest' })).toBeInTheDocument();
	expect(screen.getByText('Step 1 of 5')).toBeInTheDocument();
	await userEvent.click(screen.getByRole('button', { name: 'Start' }));
	expect(screen.getByRole('heading', { name: 'General' })).toBeInTheDocument();
	expect(screen.getByText('no heading')).toBeInTheDocument();
	await userEvent.click(screen.getByRole('button', { name: 'Back' }));
	expect(walkthrough.index).toBe(0);
	while (!walkthrough.isLast)
		await userEvent.click(screen.getByRole('button', { name: /Next|Start/ }));
	expect(screen.getByRole('heading', { name: 'All set' })).toBeInTheDocument();
	await userEvent.click(screen.getByRole('button', { name: 'Done' }));
	expect(walkthrough.isOpen).toBe(false);
});

test('Skip closes it and marks it done', async () => {
	walkthrough.start();
	render(SetupScreen, { props: { walkthrough } });
	await userEvent.click(screen.getByRole('button', { name: 'Skip the start setup' }));
	expect(walkthrough.isOpen).toBe(false);
	expect(localStorage.getItem('ag-setup-done')).toBe('1');
});

test('the Settings card starts it again, and is put away while it is up', async () => {
	localStorage.setItem('ag-setup-done', '1');
	const { container } = render(SetupCard, { props: { walkthrough } });
	await userEvent.click(screen.getByRole('button', { name: 'Run the start setup again' }));
	expect(walkthrough.isOpen).toBe(true);
	expect(container.querySelector('.card')).not.toBeVisible();
});
