import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { beforeEach, expect, test } from 'vitest';
import UpdateLine from '../../src/updates/UpdateLine.svelte';
import { SelfUpdates } from '../../src/updates/selfUpdates.svelte.js';
import { type FakeHosts, updaterOn } from '../fakes.js';

let hosts: FakeHosts = { info: { version: '', platform: 'web' } };
let updater: SelfUpdates;

const show = () => render(UpdateLine, { updater });

/** the desktop app: a newer 1.5.0 when `newer`; remembers the names of the calls */
function desktop(newer = false): string[] {
	const names: string[] = [];
	hosts.desktop = {
		call: (name) => {
			names.push(name);
			return Promise.resolve(
				name === 'updateCheck' ? { available: newer, latest: '1.5.0', current: '1.4.0' } : {}
			);
		}
	};
	return names;
}

beforeEach(() => {
	hosts = { info: { version: '1.4.0', platform: 'windows' } };
	({ updater } = updaterOn(hosts));
});

test('the line shows the product name', () => {
	show();
	expect(screen.getByRole('heading', { name: 'aGoldenNoise' })).toBeInTheDocument();
});

test('"Golden" in the product name is gold', () => {
	show();
	expect(screen.getByText('Golden').tagName).toBe('B');
});

test('a name that is not an aGolden one is shown as it is', () => {
	const other = new SelfUpdates({
		appName: 'Other',
		call: () => Promise.resolve({}),
		host: () => hosts.info
	});
	render(UpdateLine, { updater: other });
	expect(screen.getByRole('heading', { name: 'Other' })).toBeInTheDocument();
});

test('the version the host gave is shown without a trailing .0', () => {
	show();
	expect(screen.getByText('v1.4')).toBeInTheDocument();
});

test('a version with a patch number is shown whole', () => {
	hosts.info = { version: '1.4.2', platform: 'linux' };
	show();
	expect(screen.getByText('v1.4.2')).toBeInTheDocument();
});

test('in a plain browser there is no version and no button', () => {
	hosts.info = { version: '', platform: 'web' };
	show();
	expect([screen.queryByText(/^v\d/), screen.queryAllByRole('button')]).toEqual([null, []]);
});

test('in a plain browser there is no update line', () => {
	hosts.info = { version: '', platform: 'web' };
	updater.message = 'Checking…';
	show();
	expect(screen.queryByRole('status')).toBeNull();
});

test('inside the app, Check for updates asks the host and shows its answer', async () => {
	const names = desktop();
	show();
	await fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
	await waitFor(() => {
		expect(screen.getByRole('status')).toHaveTextContent('You have the latest version (v1.4.0).');
	});
	expect(names).toEqual(['updateCheck']);
});

test('a newer version found turns the button into "Update to v…"', async () => {
	desktop(true);
	show();
	await fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
	expect(await screen.findByRole('button', { name: 'Update to v1.5.0' })).toBeInTheDocument();
});

test('"Update to v…" installs it', async () => {
	const names = desktop(true);
	updater.latest = '1.5.0';
	show();
	await fireEvent.click(screen.getByRole('button', { name: 'Update to v1.5.0' }));
	await waitFor(() => {
		expect(screen.getByRole('status')).toHaveTextContent('Restarting…');
	});
	expect(names).toEqual(['updateInstall']);
});

test('the button is off while a check or an install runs', () => {
	updater.busy = true;
	show();
	expect(screen.getByRole('button', { name: 'Check for updates' })).toBeDisabled();
});

test('the line follows what the last check said', () => {
	show();
	updater.message = 'Downloading… 40%';
	flushSync();
	expect(screen.getByRole('status')).toHaveTextContent('Downloading… 40%');
});
