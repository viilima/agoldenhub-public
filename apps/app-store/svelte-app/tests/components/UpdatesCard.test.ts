import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import UpdatesCard from '#lib/components/UpdatesCard.svelte';
import { checkButton, checkScreen, hub, updates } from '#lib/state/index.js';
import { type FakeHost, fakeDesktopHost, hubInfo } from '../fixtures.js';

let host: FakeHost;

/** the card's one switch: "Install right away when I press Check for updates" */
const installNow = (): HTMLElement => screen.getByRole('checkbox');

beforeEach(() => {
	localStorage.clear();
	updates.setInstallNow(false);
	checkScreen.hide();
	hub.receive(hubInfo({ platform: 'windows', version: '1.4.0' }));
	host = fakeDesktopHost({ status: () => hubInfo({ platform: 'windows', version: '1.4.0' }) });
});
afterEach(() => {
	vi.useRealTimers();
	delete window.HUBW;
});

test('the heading shows unless the start setup puts its own', () => {
	const { unmount } = render(UpdatesCard);
	expect(screen.getByText('Updates')).toBeInTheDocument();
	unmount();
	render(UpdatesCard, { props: { heading: false } });
	expect(screen.queryByText('Updates')).toBeNull();
});

test('says which version is installed', () => {
	render(UpdatesCard);
	expect(screen.getByText('You have v1.4')).toBeInTheDocument();
});

test('"Install right away" shows and keeps what is chosen', async () => {
	render(UpdatesCard);
	expect(installNow()).not.toBeChecked();
	await userEvent.click(installNow());
	expect(updates.installNow).toBe(true);
	expect(localStorage.getItem('ag-upd-now')).toBe('1');
});

test('Check for updates starts the check; the answer shows at the top', async () => {
	render(UpdatesCard);
	await userEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
	expect(await screen.findByText('The answer shows at the top of the window.')).toBeInTheDocument();
	expect(host.argsOf('status')).toEqual([{ fresh: true }]);
	expect(checkButton.busy).toBe(true);
});

test('Force update needs a second tap, then says this copy cannot reinstall itself', async () => {
	render(UpdatesCard);
	await userEvent.click(screen.getByRole('button', { name: 'Force update' }));
	const again = screen.getByRole('button', { name: 'Tap again to reinstall it' });
	await userEvent.click(again);
	expect(
		screen.getByText("That didn't work: this copy can't install updates.")
	).toBeInTheDocument();
	expect(screen.getByRole('button', { name: 'Force update' })).toBeInTheDocument();
});

test('a single tap on Force update is forgotten after 4 s', async () => {
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
	const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
	render(UpdatesCard);
	await user.click(screen.getByRole('button', { name: 'Force update' }));
	vi.advanceTimersByTime(4000);
	expect(await screen.findByRole('button', { name: 'Force update' })).toBeInTheDocument();
});
