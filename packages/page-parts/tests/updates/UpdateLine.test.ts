import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { beforeEach, expect, test } from 'vitest';
import UpdateLine from '../../src/updates/UpdateLine.svelte';
import { type FakeHost, fakeHost } from './host.js';

let host: FakeHost;
/** the desktop app: a newer 1.5.0 when `newer` */
function desktop(newer = false): string[] {
	host = fakeHost({
		updateCheck: [() => ({ available: newer, latest: '1.5.0', current: '1.4.0' })]
	});
	return host.names;
}
/** the line as an app shows it: the host's version, inside the app unless `browser` */
const show = (version = '1.4.0', browser = false) =>
	render(UpdateLine, {
		updater: host.updater,
		appName: 'aGoldenNoise',
		version,
		hasHost: !browser
	});

beforeEach(() => {
	host = fakeHost();
});

test('the line shows the product name', () => {
	show();
	expect(screen.getByRole('heading', { name: 'aGoldenNoise' })).toBeInTheDocument();
});

test('the version the host gave is shown without a trailing .0', () => {
	show();
	expect(screen.getByText('v1.4')).toBeInTheDocument();
});

test('a version with a patch number is shown whole', () => {
	show('1.4.2');
	expect(screen.getByText('v1.4.2')).toBeInTheDocument();
});

test('in a plain browser there is no version and no button', () => {
	show('', true);
	expect([screen.queryByText(/^v\d/), screen.queryAllByRole('button')]).toEqual([null, []]);
});

test('in a plain browser there is no update line', () => {
	host.updater.message = 'Checking…';
	show('', true);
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
	host.updater.latest = '1.5.0';
	show();
	await fireEvent.click(screen.getByRole('button', { name: 'Update to v1.5.0' }));
	await waitFor(() => {
		expect(screen.getByRole('status')).toHaveTextContent('Restarting…');
	});
	expect(names).toEqual(['updateInstall']);
});

test('the button is off while a check or an install runs', () => {
	host.updater.busy = true;
	show();
	expect(screen.getByRole('button', { name: 'Check for updates' })).toBeDisabled();
});

test('the line follows what the last check said', () => {
	show();
	host.updater.message = 'Downloading… 40%';
	flushSync();
	expect(screen.getByRole('status')).toHaveTextContent('Downloading… 40%');
});
