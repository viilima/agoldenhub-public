import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test } from 'vitest';
import SetupCard from '../src/SetupCard.svelte';
import SetupScreen from '../src/SetupScreen.svelte';
import { setupTexts } from '../src/setup-texts.js';
import { Walkthrough } from '../src/walkthrough.svelte.js';
import { STEPS, answer } from './setup-steps.svelte.js';

const texts = setupTexts();
let walkthrough: Walkthrough;

beforeEach(() => {
	localStorage.clear();
	answer.came = true;
	document.title = 'aGoldenTest';
	walkthrough = new Walkthrough({ doneKey: 'test-setup-done', steps: STEPS });
});
afterEach(() => {
	walkthrough.close();
});

test('welcome with the page title, each card without its heading, then "All set"', async () => {
	walkthrough.start();
	render(SetupScreen, { props: { walkthrough, texts } });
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
	render(SetupScreen, { props: { walkthrough, texts } });
	await userEvent.click(screen.getByRole('button', { name: 'Skip the start setup' }));
	expect(walkthrough.isOpen).toBe(false);
	expect(localStorage.getItem('test-setup-done')).toBe('1');
});

test('the Settings card starts it again, and is put away while it is up', async () => {
	localStorage.setItem('test-setup-done', '1');
	const { container } = render(SetupCard, { props: { walkthrough, texts } });
	await userEvent.click(screen.getByRole('button', { name: 'Run the start setup again' }));
	expect(walkthrough.isOpen).toBe(true);
	expect(container.querySelector('.card')).not.toBeVisible();
});

test('an app that asks for it gets the language list first, before the welcome', async () => {
	walkthrough = new Walkthrough({ doneKey: 'test-setup-done', steps: STEPS, language: true });
	walkthrough.start();
	render(SetupScreen, { props: { walkthrough, texts, reload: () => {} } });
	expect(screen.getByRole('heading', { name: 'Language' })).toBeInTheDocument();
	expect(screen.getByRole('radiogroup', { name: 'Language' })).toBeInTheDocument();
	expect(screen.getByText('Step 1 of 6')).toBeInTheDocument();
	expect(localStorage.getItem('ag-lang-asked')).toBe('1');
	await userEvent.click(screen.getByRole('button', { name: 'Next' }));
	expect(screen.getByRole('heading', { name: 'Welcome to aGoldenTest' })).toBeInTheDocument();
	expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
});

test('after picking another language the page reloads, and the setup carries on at the welcome', async () => {
	walkthrough = new Walkthrough({ doneKey: 'test-setup-done', steps: STEPS, language: true });
	walkthrough.start();
	let reloaded = false;
	render(SetupScreen, {
		props: {
			walkthrough,
			texts,
			reload: () => {
				reloaded = true;
			}
		}
	});
	await userEvent.click(screen.getByRole('radio', { name: 'Français' }));
	expect(reloaded).toBe(true);
	expect(localStorage.getItem('ag-lang')).toBe('fr');
	// the reloaded page opens it again
	walkthrough.close();
	const again = new Walkthrough({ doneKey: 'test-setup-done', steps: STEPS, language: true });
	again.start();
	expect(again.isWelcome).toBe(true);
	expect(again.index).toBe(1);
	again.close();
	sessionStorage.clear();
});
