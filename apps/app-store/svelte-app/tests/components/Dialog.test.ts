import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import Dialog from '#lib/components/Dialog.svelte';
import { overlays } from '#lib/state/index.js';
import { app } from '../fixtures.js';

const ask = () =>
	overlays.askAdmin(app({ name: 'aGoldenNet', adminCan: ['open ports', 'read drivers'] }));

afterEach(() => {
	overlays.adminQuestion?.respond(false);
});

test('nothing shows until a question is asked', () => {
	render(Dialog);
	expect(screen.queryByRole('dialog')).toBeNull();
});

test('asks about the app, listing what it gains; Cancel has the focus', async () => {
	render(Dialog);
	void ask();
	const dialog = await screen.findByRole('dialog', { name: 'Run aGoldenNet as administrator?' });
	const gains = within(dialog).getByText('As administrator, aGoldenNet can also:').parentElement;
	expect(
		within(gains ?? dialog)
			.getAllByRole('listitem')
			.map((item) => item.textContent)
	).toEqual(['open ports', 'read drivers']);
	await expect
		.poll(() => document.activeElement)
		.toBe(screen.getByRole('button', { name: 'Cancel' }));
});

test('"Turn it on" answers yes and closes it', async () => {
	render(Dialog);
	const answer = ask();
	await userEvent.click(await screen.findByRole('button', { name: 'Turn it on' }));
	expect(await answer).toBe(true);
	expect(screen.queryByRole('dialog')).toBeNull();
});

test.each([
	['Cancel', () => userEvent.click(screen.getByRole('button', { name: 'Cancel' }))],
	['✕', () => userEvent.click(screen.getByRole('button', { name: 'Close' }))],
	['Esc', () => userEvent.keyboard('{Escape}')],
	['a click outside', () => userEvent.click(screen.getByRole('dialog'))]
])('%s answers no', async (_, close) => {
	render(Dialog);
	const answer = ask();
	await screen.findByRole('dialog');
	await close();
	expect(await answer).toBe(false);
	expect(screen.queryByRole('dialog')).toBeNull();
});

test('Enter alone never turns it on', async () => {
	render(Dialog);
	const answer = ask();
	await screen.findByRole('dialog');
	await expect.poll(() => document.activeElement?.textContent.trim()).toBe('Cancel');
	await userEvent.keyboard('{Enter}');
	expect(await answer).toBe(false);
});
