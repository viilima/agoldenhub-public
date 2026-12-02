import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { SetupScreen } from '@agoldenhub/svelte-components';
import { texts, walkthrough } from '#lib/components/setup/index.js';
import { hub } from '#lib/state/index.js';
import { hubInfo } from '../../fixtures.js';

// The hub's start setup on screen: svelte-components' SetupScreen with the hub's walkthrough and steps (the screen's
// own tests: packages/svelte-components/tests/SetupScreen.test.ts).
let afterClose: () => void;

/** the setup, started, on screen; past its first screen, the language list, unless asked (it has its own test) */
function shown({ language = false } = {}) {
	afterClose = vi.fn();
	walkthrough.start({ afterClose });
	if (!language && walkthrough.isLanguage) walkthrough.next();
	return render(SetupScreen, { props: { walkthrough, texts } });
}

const button = (name: string) => screen.getByRole('button', { name });
const stepLine = () => screen.getByText(new RegExp(`^${texts.step}`));

beforeEach(() => {
	localStorage.clear();
	document.title = 'aGoldenHub';
	hub.receive(hubInfo({ platform: 'linux' })); // the General step has something to show
});
afterEach(() => {
	walkthrough.close();
	vi.unstubAllGlobals();
});

test('after the language list, the welcome screen, with Start ready to press', () => {
	shown();
	expect(screen.getByRole('dialog', { name: texts.title })).toBeInTheDocument();
	expect(screen.getByRole('heading', { name: `${texts.welcome}aGoldenHub` })).toBeInTheDocument();
	// the language list is screen 1
	expect(stepLine()).toHaveTextContent(`${texts.step}2${texts.of}7`);
	expect(button(texts.start)).toHaveFocus();
});

test('Start and Next go through each settings group, Back goes back', async () => {
	shown();
	await userEvent.click(button(texts.start));
	expect(screen.getByRole('heading', { name: texts.general })).toBeInTheDocument();
	expect(stepLine()).toHaveTextContent(`${texts.step}3${texts.of}7`);
	expect(button(texts.next)).toHaveFocus();
	await userEvent.click(button(texts.next));
	expect(screen.getByRole('heading', { name: 'Claude' })).toBeInTheDocument();
	await userEvent.click(button(texts.back));
	expect(screen.getByRole('heading', { name: texts.general })).toBeInTheDocument();
});

test('each group shows the live Settings card, without its own heading', async () => {
	shown();
	await userEvent.click(button(texts.start));
	await userEvent.click(button(texts.next));
	await userEvent.click(button(texts.next));
	expect(screen.getByRole('heading', { name: 'Display' })).toBeInTheDocument();
	expect(screen.getByRole('group', { name: 'Apps list' })).toBeInTheDocument();
	expect(screen.getAllByText('Display')).toHaveLength(1);
});

test('Esc goes back one screen', async () => {
	shown();
	await userEvent.click(button(texts.start));
	await userEvent.click(button(texts.next));
	await userEvent.keyboard('{Escape}');
	expect(screen.getByRole('heading', { name: texts.general })).toBeInTheDocument();
});

test('the last screen: no Skip, and Done closes it for good', async () => {
	shown();
	await userEvent.click(button(texts.start));
	for (let step = 0; step < 4; step++) await userEvent.click(button(texts.next));
	expect(screen.getByRole('heading', { name: texts.allSet })).toBeInTheDocument();
	expect(screen.queryByRole('button', { name: texts.skip })).toBeNull();
	await userEvent.click(button(texts.done));
	expect(walkthrough.isOpen).toBe(false);
	expect(localStorage.getItem('ag-setup-done')).toBe('1');
	expect(afterClose).toHaveBeenCalledOnce();
});

test('Skip closes it at once, also for good', async () => {
	shown();
	await userEvent.click(button(texts.skip));
	expect(walkthrough.isOpen).toBe(false);
	expect(localStorage.getItem('ag-setup-done')).toBe('1');
});

test('the page behind it does not scroll while it is up, and its veil is lifted', () => {
	document.documentElement.classList.add('agsu-wait');
	const { unmount } = shown();
	expect(document.documentElement).not.toHaveClass('agsu-wait');
	expect(document.documentElement.style.overflow).toBe('hidden');
	unmount();
	expect(document.documentElement.style.overflow).toBe('');
});

test('before the app has answered, the General group is left out', () => {
	hub.hasList = false;
	shown();
	expect(stepLine()).toHaveTextContent(`${texts.step}2${texts.of}6`);
});

test('the setup starts with the language list, then the welcome', async () => {
	shown({ language: true });
	expect(screen.getByRole('radiogroup')).toBeInTheDocument();
	expect(screen.queryByRole('button', { name: texts.back })).toBeNull();
	await userEvent.click(button(texts.next));
	expect(screen.getByRole('heading', { name: `${texts.welcome}aGoldenHub` })).toBeInTheDocument();
});
