import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { TimesUpOverlay, timesUp } from '#lib/components/timesup/index.js';

// components share the page's one Svelte, so the state is reset rather than loaded fresh
const setup = (): void => {
	render(TimesUpOverlay);
};

beforeEach(() => {
	localStorage.clear();
	vi.stubGlobal('indexedDB', undefined);
	timesUp.dismiss();
	timesUp.setFlash(false);
	document.title = 'aGoldenTimer';
});
afterEach(() => {
	timesUp.dismiss();
	vi.unstubAllGlobals();
});

test('nothing shows until something is done', () => {
	setup();
	expect(screen.queryByRole('alert')).toBeNull();
	expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('a bar names what is done; Dismiss stops it and tells the timer', async () => {
	setup();
	const dismissed = vi.fn();
	timesUp.ring({ title: 'Random timer', ondismiss: dismissed });
	const bar = await screen.findByRole('alert', { name: "Time's up" });
	expect(bar).toHaveTextContent('Random timer is done');
	expect(document.title).toBe('⏰ Time! — aGoldenTimer');
	await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
	expect(dismissed).toHaveBeenCalledOnce();
	expect(screen.queryByRole('alert')).toBeNull();
	expect(document.title).toBe('aGoldenTimer');
});

test('several at once are named together, more than two are counted', async () => {
	setup();
	timesUp.ring({ title: 'Tea' });
	timesUp.ring({ title: 'Eggs' });
	expect(await screen.findByRole('alert')).toHaveTextContent('Tea · Eggs are done');
	timesUp.ring({ title: 'Pasta' });
	expect(await screen.findByRole('alert')).toHaveTextContent('3 timers are done');
	timesUp.dismiss();
});

test('with flash on the whole screen flashes; Space or Esc dismisses', async () => {
	timesUp.setFlash(true);
	setup();
	timesUp.ring({ title: 'Random timer' });
	expect(await screen.findByRole('alertdialog', { name: "Time's up" })).toHaveTextContent(
		'Random timer is done'
	);
	await userEvent.keyboard(' ');
	expect(screen.queryByRole('alertdialog')).toBeNull();
	timesUp.ring({ title: 'Tea' });
	await screen.findByRole('alertdialog');
	await userEvent.keyboard('{Escape}');
	expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('without flash Space is left alone (it flips the coin), Esc still dismisses', async () => {
	setup();
	timesUp.ring({ title: 'Tea' });
	await screen.findByRole('alert');
	await userEvent.keyboard(' ');
	expect(screen.getByRole('alert')).toBeInTheDocument();
	await userEvent.keyboard('{Escape}');
	expect(screen.queryByRole('alert')).toBeNull();
});
