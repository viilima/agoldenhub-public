import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { flushSync } from 'svelte';
import { afterEach, beforeEach, expect, test } from 'vitest';
import UpdateLog from '#lib/components/hub/UpdateLog.svelte';
import { overlays } from '#lib/state/index.js';
import { type FakeHost, fakeDesktopHost } from '../../fixtures.js';

let host: FakeHost;

const title = 'Update log (newest at the bottom, the last 500 lines)';

beforeEach(() => {
	host = fakeDesktopHost();
	overlays.updateLog = null;
});
afterEach(() => {
	delete window.HUBW;
});

test('shows nothing while closed; open, it shows the log', () => {
	render(UpdateLog);
	expect(screen.queryByRole('dialog')).toBeNull();
	overlays.updateLog = { text: 'Updated: A.\nUpdated: B.' };
	flushSync();
	expect(screen.getByRole('dialog', { name: title })).toBeInTheDocument();
	expect(screen.getByText(/Updated: A\./)).toHaveTextContent('Updated: A. Updated: B.');
});

test('"Clear the log" clears it and says so in place', async () => {
	overlays.updateLog = { text: 'old' };
	render(UpdateLog);
	host.handlers.updateLog = () => true;
	await userEvent.click(screen.getByRole('button', { name: 'Clear the log' }));
	expect(host.argsOf('updateLog')).toEqual([{ clear: true }]);
	expect(
		await screen.findByText('Cleared. It fills in again at the next update.')
	).toBeInTheDocument();
});

test('✕ closes it', async () => {
	overlays.updateLog = { text: 'old' };
	render(UpdateLog);
	await userEvent.click(screen.getByRole('button', { name: 'Close' }));
	expect(overlays.updateLog).toBeNull();
	expect(screen.queryByRole('dialog')).toBeNull();
});
