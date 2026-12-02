import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { afterEach, beforeEach, expect, test } from 'vitest';
import UpdateLine from '#lib/components/updates/UpdateLine.svelte';
import { updateLine } from '#lib/components/updates/updates.svelte.js';
import { hostInfo } from '#lib/state/index.js';

/** the desktop app: a newer 1.5.0 when `newer`; remembers the names of the calls */
function desktop(newer = false): string[] {
	const names: string[] = [];
	window.HUBW = {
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
	updateLine.busy = false;
	updateLine.message = '';
	updateLine.latest = '';
	hostInfo.receive({ version: '1.4.0', platform: 'windows' });
});
afterEach(() => {
	delete window.HUBW;
});

test('the line shows the product name', () => {
	render(UpdateLine);
	expect(screen.getByRole('heading', { name: 'aGoldenNoise' })).toBeInTheDocument();
});

test('the version the host gave is shown without a trailing .0', () => {
	render(UpdateLine);
	expect(screen.getByText('v1.4')).toBeInTheDocument();
});

test('a version with a patch number is shown whole', () => {
	hostInfo.receive({ version: '1.4.2', platform: 'linux' });
	render(UpdateLine);
	expect(screen.getByText('v1.4.2')).toBeInTheDocument();
});

test('in a plain browser there is no version and no button', () => {
	hostInfo.receive({});
	render(UpdateLine);
	expect([screen.queryByText(/^v\d/), screen.queryAllByRole('button')]).toEqual([null, []]);
});

test('in a plain browser there is no update line', () => {
	hostInfo.receive({});
	updateLine.message = 'Checking…';
	render(UpdateLine);
	expect(screen.queryByRole('status')).toBeNull();
});

test('inside the app, Check for updates asks the host and shows its answer', async () => {
	const names = desktop();
	render(UpdateLine);
	await fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
	await waitFor(() => {
		expect(screen.getByRole('status')).toHaveTextContent('You have the latest version (v1.4.0).');
	});
	expect(names).toEqual(['updateCheck']);
});

test('a newer version found turns the button into "Update to v…"', async () => {
	desktop(true);
	render(UpdateLine);
	await fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
	expect(await screen.findByRole('button', { name: 'Update to v1.5.0' })).toBeInTheDocument();
});

test('"Update to v…" installs it', async () => {
	const names = desktop(true);
	updateLine.latest = '1.5.0';
	render(UpdateLine);
	await fireEvent.click(screen.getByRole('button', { name: 'Update to v1.5.0' }));
	await waitFor(() => {
		expect(screen.getByRole('status')).toHaveTextContent('Restarting…');
	});
	expect(names).toEqual(['updateInstall']);
});

test('the button is off while a check or an install runs', () => {
	updateLine.busy = true;
	render(UpdateLine);
	expect(screen.getByRole('button', { name: 'Check for updates' })).toBeDisabled();
});

test('the line follows what the last check said', () => {
	render(UpdateLine);
	updateLine.message = 'Downloading… 40%';
	flushSync();
	expect(screen.getByRole('status')).toHaveTextContent('Downloading… 40%');
});
