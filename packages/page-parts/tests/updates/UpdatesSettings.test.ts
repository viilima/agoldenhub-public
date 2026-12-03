import { CHECK_ON_OPEN_KEY, INSTALL_NOW_KEY, updates } from '@agoldenhub/page';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { beforeEach, expect, test } from 'vitest';
import UpdatesSettings from '../../src/updates/UpdatesSettings.svelte';
import { type FakeHost, UP_TO_DATE, fakeHost } from './host.js';

const CHECK_ON_OPEN = 'Check for updates when the app opens';

let host: FakeHost;
/** the desktop app: up to date at 1.4.0 */
function desktop(): string[] {
	host = fakeHost({ updateCheck: [UP_TO_DATE] });
	return host.names;
}
const show = (heading = true) =>
	render(UpdatesSettings, {
		updater: host.updater,
		appName: 'aGoldenNoise',
		version: '1.4.0',
		heading
	});

beforeEach(() => {
	localStorage.clear();
	updates.setCheckOnOpen(false);
	updates.setInstallNow(false);
	host = fakeHost();
});

test('"Check for updates when the app opens" comes first, off by default', () => {
	show();
	expect(screen.getAllByRole('checkbox')[0]).toBe(
		screen.getByRole('checkbox', { name: CHECK_ON_OPEN })
	);
});

test('the switch is off when the app opens without checking', () => {
	show();
	expect(screen.getByRole('checkbox', { name: CHECK_ON_OPEN })).not.toBeChecked();
});

test('turning "Check for updates when the app opens" on saves ag-autocheck as 1', async () => {
	show();
	await fireEvent.click(screen.getByRole('checkbox', { name: CHECK_ON_OPEN }));
	expect([updates.checkOnOpen, localStorage.getItem(CHECK_ON_OPEN_KEY)]).toEqual([true, '1']);
});

test('turning it off again saves ag-autocheck as 0', async () => {
	updates.setCheckOnOpen(true);
	show();
	await fireEvent.click(screen.getByRole('checkbox', { name: CHECK_ON_OPEN }));
	expect([updates.checkOnOpen, localStorage.getItem(CHECK_ON_OPEN_KEY)]).toEqual([false, '0']);
});

test('the "Install right away" switch saves its own choice', async () => {
	show();
	const checkOnOpen = screen.getByRole('checkbox', { name: CHECK_ON_OPEN });
	const [installNow] = screen.getAllByRole('checkbox').filter((box) => box !== checkOnOpen);
	if (!installNow) throw new Error('no "Install right away" switch');
	await fireEvent.click(installNow);
	expect([updates.installNow, localStorage.getItem(INSTALL_NOW_KEY)]).toEqual([true, '1']);
});

test('the installed version is shown', () => {
	show();
	expect(screen.getByText('You have v1.4.0')).toBeInTheDocument();
});

test('Check for updates asks the host, and its answer goes to the update line', async () => {
	const names = desktop();
	show();
	await fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
	await waitFor(() => {
		expect(host.updater.message).toBe('You have the latest version (v1.4.0).');
	});
	expect(names).toEqual(['updateCheck']);
});

test('Check for updates says the answer shows at the top', async () => {
	desktop();
	show();
	await fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
	expect(await screen.findByText('The answer shows at the top of the window.')).toBeInTheDocument();
});

test('Force update, tapped twice, checks and reinstalls', async () => {
	const names = desktop();
	show();
	await fireEvent.click(screen.getByRole('button', { name: 'Force update' }));
	await fireEvent.click(screen.getByRole('button', { name: 'Tap again to reinstall it' }));
	expect(await screen.findByText('Restarting…')).toBeInTheDocument();
	expect(names).toEqual(['updateCheck', 'updateInstall']);
});

test('Force update tapped once asks nothing yet', async () => {
	const names = desktop();
	show();
	await fireEvent.click(screen.getByRole('button', { name: 'Force update' }));
	expect(names).toEqual([]);
});

test('without the heading the card has no "Updates" title', () => {
	show(false);
	expect(screen.queryByRole('heading', { name: 'Updates' })).toBeNull();
});
