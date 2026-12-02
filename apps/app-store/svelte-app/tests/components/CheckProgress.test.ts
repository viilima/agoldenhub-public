import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { flushSync } from 'svelte';
import { beforeEach, expect, test } from 'vitest';
import CheckProgress from '#lib/components/CheckProgress.svelte';
import { checkScreen } from '#lib/state/index.js';

const screenBox = (): HTMLElement =>
	screen.getByRole('heading', { hidden: true }).closest('#check-screen') as HTMLElement;

beforeEach(() => {
	checkScreen.respond?.(false);
	checkScreen.hide();
});

test('hidden until a check starts; then says what it does', () => {
	render(CheckProgress);
	expect(screenBox()).not.toBeVisible();
	checkScreen.show();
	flushSync();
	expect(screenBox()).toBeVisible();
	expect(screen.getByRole('heading', { name: 'Checking for updates…' })).toBeInTheDocument();
	expect(screen.getByText(/^Apps:/)).toHaveTextContent('Apps: asking GitHub…');
});

test('the result line, with its bold part, and a note', () => {
	render(CheckProgress);
	checkScreen.show();
	checkScreen.appsLine = { bold: '2 updates found', rest: ': A, B' };
	checkScreen.note = 'Updating A…';
	flushSync();
	expect(screen.getByText(/^Apps:/)).toHaveTextContent('Apps: 2 updates found: A, B');
	expect(screen.getByText('2 updates found').tagName).toBe('B');
	expect(screen.getByText('Updating A…')).toBeInTheDocument();
});

test('Update all / Later only while offered; Update all has the focus and answers yes', async () => {
	render(CheckProgress);
	checkScreen.show();
	flushSync();
	expect(screen.queryByRole('button')).toBeNull();
	const answer = checkScreen.offerUpdate();
	flushSync();
	const updateAll = screen.getByRole('button', { name: 'Update all' });
	expect(updateAll).toHaveFocus();
	await userEvent.click(updateAll);
	expect(await answer).toBe(true);
	expect(screen.queryByRole('button', { name: 'Later' })).toBeNull();
});

test('Later answers no', async () => {
	render(CheckProgress);
	checkScreen.show();
	const answer = checkScreen.offerUpdate();
	flushSync();
	await userEvent.click(screen.getByRole('button', { name: 'Later' }));
	expect(await answer).toBe(false);
});
