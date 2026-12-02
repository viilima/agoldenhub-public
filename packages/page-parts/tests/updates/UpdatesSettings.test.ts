import { CHECK_ON_OPEN_KEY, INSTALL_NOW_KEY, updates } from '@agoldenhub/page';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { beforeEach, expect, test } from 'vitest';
import UpdatesSettings from '../../src/updates/UpdatesSettings.svelte';
import type { SelfUpdates } from '../../src/updates/selfUpdates.svelte.js';
import { type FakeHosts, updaterOn } from '../fakes.js';

const CHECK_ON_OPEN = 'Check for updates when the app opens';

let hosts: FakeHosts = { info: { version: '', platform: 'web' } };
let updater: SelfUpdates;

/** the desktop app: up to date at 1.4.0; remembers the names of the calls */
function desktop(): string[] {
	const names: string[] = [];
	hosts.desktop = {
		call: (name) => {
			names.push(name);
			return Promise.resolve(name === 'updateCheck' ? { available: false, current: '1.4.0' } : {});
		}
	};
	return names;
}

beforeEach(() => {
	localStorage.clear();
	updates.setCheckOnOpen(false);
	updates.setInstallNow(false);
	hosts = { info: { version: '1.4.0', platform: 'windows' } };
	({ updater } = updaterOn(hosts));
});

test('"Check for updates when the app opens" comes first, off by default', () => {
	render(UpdatesSettings, { updater });
	expect(screen.getAllByRole('checkbox')[0]).toBe(
		screen.getByRole('checkbox', { name: CHECK_ON_OPEN })
	);
});

test('the switch is off when the app opens without checking', () => {
	render(UpdatesSettings, { updater });
	expect(screen.getByRole('checkbox', { name: CHECK_ON_OPEN })).not.toBeChecked();
});

test('turning "Check for updates when the app opens" on saves ag-autocheck as 1', async () => {
	render(UpdatesSettings, { updater });
	await fireEvent.click(screen.getByRole('checkbox', { name: CHECK_ON_OPEN }));
	expect([updates.checkOnOpen, localStorage.getItem(CHECK_ON_OPEN_KEY)]).toEqual([true, '1']);
});

test('turning it off again saves ag-autocheck as 0', async () => {
	updates.setCheckOnOpen(true);
	render(UpdatesSettings, { updater });
	await fireEvent.click(screen.getByRole('checkbox', { name: CHECK_ON_OPEN }));
	expect([updates.checkOnOpen, localStorage.getItem(CHECK_ON_OPEN_KEY)]).toEqual([false, '0']);
});

test('the "Install right away" switch saves its own choice', async () => {
	render(UpdatesSettings, { updater });
	const checkOnOpen = screen.getByRole('checkbox', { name: CHECK_ON_OPEN });
	const [installNow] = screen.getAllByRole('checkbox').filter((box) => box !== checkOnOpen);
	if (!installNow) throw new Error('no "Install right away" switch');
	await fireEvent.click(installNow);
	expect([updates.installNow, localStorage.getItem(INSTALL_NOW_KEY)]).toEqual([true, '1']);
});

test('the installed version is shown', () => {
	render(UpdatesSettings, { updater });
	expect(screen.getByText('You have v1.4.0')).toBeInTheDocument();
});

test('Check for updates asks the host, and its answer goes to the update line', async () => {
	const names = desktop();
	render(UpdatesSettings, { updater });
	await fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
	await waitFor(() => {
		expect(updater.message).toBe('You have the latest version (v1.4.0).');
	});
	expect(names).toEqual(['updateCheck']);
});

test('Check for updates says the answer shows at the top', async () => {
	desktop();
	render(UpdatesSettings, { updater });
	await fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
	expect(await screen.findByText('The answer shows at the top of the window.')).toBeInTheDocument();
});

test('Force update, tapped twice, checks and reinstalls', async () => {
	const names = desktop();
	render(UpdatesSettings, { updater });
	await fireEvent.click(screen.getByRole('button', { name: 'Force update' }));
	await fireEvent.click(screen.getByRole('button', { name: 'Tap again to reinstall it' }));
	expect(await screen.findByText('Restarting…')).toBeInTheDocument();
	expect(names).toEqual(['updateCheck', 'updateInstall']);
});

test('Force update tapped once asks nothing yet', async () => {
	const names = desktop();
	render(UpdatesSettings, { updater });
	await fireEvent.click(screen.getByRole('button', { name: 'Force update' }));
	expect(names).toEqual([]);
});

test('without the heading the card has no "Updates" title', () => {
	render(UpdatesSettings, { updater, heading: false });
	expect(screen.queryByRole('heading', { name: 'Updates' })).toBeNull();
});
