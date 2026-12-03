import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { beforeEach, expect, test } from 'vitest';
import UpdateLine from '../../src/updates/UpdateLine.svelte';
import { type FakeHost, failing, fakeHost } from './host.js';

let host: FakeHost;
/** the desktop app: a newer 1.5.0 when `newer` */
function desktop(newer = false): string[] {
	host = fakeHost({
		updateCheck: [() => ({ available: newer, latest: '1.5.0', current: '1.4.0' })]
	});
	return host.names;
}
/** the line as an app shows it: the host's version, inside the app unless `browser`, on a phone when `android` */
const show = (version = '1.4.0', browser = false, android = false) =>
	render(UpdateLine, {
		updater: host.updater,
		appName: 'aGoldenNoise',
		icon: 'data:,',
		version,
		hasHost: !browser,
		android
	});

beforeEach(() => {
	host = fakeHost();
});

test('the name bar shows the product name and the system', () => {
	const { container } = show();
	expect(container).toHaveTextContent('aGoldenNoise');
	expect(container.querySelector('.platform')).toBeInTheDocument();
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

test('the button says it is checking, then "✓ Up to date"', async () => {
	let answer: (value: unknown) => void = () => undefined;
	host = fakeHost({
		updateCheck: [
			() =>
				new Promise((resolve) => {
					answer = resolve;
				})
		]
	});
	show();
	await fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
	expect(screen.getByRole('button', { name: 'Checking for updates…' })).toBeDisabled();
	answer({ available: false, current: '1.4.0' });
	expect(await screen.findByRole('button', { name: '✓ Up to date' })).toBeInTheDocument();
});

test('a check that fails: the button says "Couldn\'t check"', async () => {
	host = fakeHost({ updateCheck: [failing('no-token')] });
	show();
	await fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
	expect(await screen.findByRole('button', { name: "Couldn't check" })).toBeInTheDocument();
});

test('on a phone the button shows only while a check runs or says how it went', async () => {
	show('1.4.0', false, true);
	expect(screen.queryByRole('button')).toBeNull();
	host.updater.checkButton.start();
	expect(await screen.findByRole('button', { name: 'Checking for updates…' })).toBeInTheDocument();
});

test('on a phone a waiting update still shows its button', () => {
	host.updater.latest = '1.5.0';
	show('1.4.0', false, true);
	expect(screen.getByRole('button', { name: 'Update to v1.5.0' })).toBeInTheDocument();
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
