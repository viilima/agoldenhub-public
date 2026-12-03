import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import SettingsRows from '#lib/components/hub/SettingsRows.svelte';
import type { HubInfo } from '#lib/contract/index.js';
import { hub, overlays, toastState } from '#lib/state/index.js';
import { deferred, type FakeHost, fakeDesktopHost, hubInfo } from '../../fixtures.js';

let host: FakeHost;
let status: HubInfo;

function showing(info: HubInfo): void {
	status = info;
	hub.receive(structuredClone(info));
	render(SettingsRows);
}

/** the row with this title (the switches carry no name of their own: the row's title says what they are) */
const row = (title: string): HTMLElement => {
	const found = screen.getByText(title).closest<HTMLElement>('.sw');
	if (!found) throw new Error(`no row ${title}`);
	return found;
};
const toggle = (title: string): HTMLElement => within(row(title)).getByRole('checkbox');
const titles = (): string[] =>
	Array.from(document.querySelectorAll('.sw .t > b')).map((title) => title.textContent.trim());

beforeEach(() => {
	host = fakeDesktopHost({ status: () => structuredClone(status) });
	toastState.close();
	overlays.updateLog = null;
	for (const key of Object.keys(hub.pressed)) Reflect.deleteProperty(hub.pressed, key);
});
afterEach(() => {
	delete window.HUBW;
});

test('nothing until the app has answered', () => {
	hub.receive(hubInfo());
	hub.hasList = false;
	render(SettingsRows);
	expect(titles()).toEqual([]);
});

describe('which rows each system has', () => {
	test('Windows', () => {
		showing(hubInfo({ platform: 'windows' }));
		expect(titles()).toEqual([
			'Tell me about updates',
			'Update log',
			'Install new apps in',
			'Add a Start-menu shortcut when installing an app',
			'Sort my apps by how much I use them',
			'Start with Windows'
		]);
	});

	test('Linux', () => {
		showing(hubInfo({ platform: 'linux' }));
		expect(titles()).toEqual([
			'Tell me about updates',
			'Update log',
			'Start when I sign in',
			'Add apps to the app menu'
		]);
	});

	test('Android: "Update my apps automatically" only with root installs on', () => {
		showing(hubInfo({ platform: 'android' }));
		expect(titles()).toEqual([
			'Tell me about updates',
			'Update log',
			'Install without asking (root)'
		]);
	});

	test('Android with root installs on', () => {
		showing(hubInfo({ platform: 'android', root: true }));
		expect(titles()).toContain('Update my apps automatically');
	});

	test.each([
		['windows', /Windows notification/],
		['linux', /Start when I sign in/],
		['android', /when you pull down/]
	] as const)('the notification hint fits %s', (platform, hint) => {
		showing(hubInfo({ platform }));
		expect(within(row('Tell me about updates')).getByText(hint)).toBeInTheDocument();
	});
});

describe('the switches', () => {
	test('show what is set', () => {
		showing(hubInfo({ platform: 'linux', notify: true, menu: false }));
		expect(toggle('Tell me about updates')).toBeChecked();
		expect(toggle('Add apps to the app menu')).not.toBeChecked();
	});

	test('flipping one saves it and shows it at once', async () => {
		showing(hubInfo({ platform: 'windows' }));
		const saved = deferred();
		host.handlers.settings = () => saved.promise;
		await userEvent.click(toggle('Start with Windows'));
		expect(host.argsOf('settings')).toEqual([{ startup: true }]);
		expect(toggle('Start with Windows')).toBeChecked();
		status = { ...status, startup: true };
		saved.resolve({});
	});

	test('one the app refuses goes back', async () => {
		showing(hubInfo({ platform: 'windows' }));
		host.handlers.settings = () => {
			throw new Error('Not allowed');
		};
		await userEvent.click(toggle('Add a Start-menu shortcut when installing an app'));
		await expect
			.poll(() => toggle('Add a Start-menu shortcut when installing an app'))
			.not.toBeChecked();
		expect(toastState.message).toBe('Not allowed');
	});

	test('turning on root installs brings "Update my apps automatically"', async () => {
		showing(hubInfo({ platform: 'android' }));
		host.handlers.settings = () => {
			status = { ...status, root: true };
			return {};
		};
		await userEvent.click(toggle('Install without asking (root)'));
		expect(await screen.findByText('Update my apps automatically')).toBeInTheDocument();
	});
});

describe('Install new apps in (Windows)', () => {
	test('the default folder: says so, and offers only Change…', async () => {
		showing(hubInfo({ platform: 'windows', installDir: 'C:\\aGolden', installCustom: false }));
		expect(
			within(row('Install new apps in')).getByText(/^C:\\aGolden \(the default\)\./)
		).toBeInTheDocument();
		expect(
			within(row('Install new apps in'))
				.getAllByRole('button')
				.map((b) => b.textContent.trim())
		).toEqual(['Change…']);
		await userEvent.click(screen.getByRole('button', { name: 'Change…' }));
		expect(host.argsOf('settings')).toEqual([{ installDir: 'pick' }]);
	});

	test('a folder of your own: "Use the default" goes back to it', async () => {
		showing(
			hubInfo({
				platform: 'windows',
				installDir: 'D:\\Apps',
				installCustom: true,
				installDefault: 'C:\\aGolden'
			})
		);
		expect(within(row('Install new apps in')).getByText(/^D:\\Apps\./)).toBeInTheDocument();
		await userEvent.click(screen.getByRole('button', { name: 'Use the default (C:\\aGolden)' }));
		expect(host.argsOf('settings')).toEqual([{ installDir: 'default' }]);
	});
});

describe('Update log', () => {
	test('Android answers { text }', async () => {
		showing(hubInfo({ platform: 'android' }));
		host.handlers.updateLog = () => ({ text: 'page error: x' });
		await userEvent.click(screen.getByRole('button', { name: 'Show the update log' }));
		expect(overlays.updateLog).toEqual({ text: 'page error: x' });
	});

	test('"Show the update log" opens it with its text', async () => {
		showing(hubInfo({ platform: 'linux' }));
		host.handlers.updateLog = () => 'Updated: A.';
		await userEvent.click(screen.getByRole('button', { name: 'Show the update log' }));
		expect(overlays.updateLog).toEqual({ text: 'Updated: A.' });
	});

	test('"Clear the log" clears it, and waits while it does', async () => {
		showing(hubInfo({ platform: 'windows' }));
		const cleared = deferred();
		host.handlers.updateLog = () => cleared.promise;
		await userEvent.click(screen.getByRole('button', { name: 'Clear the log' }));
		expect(host.argsOf('updateLog')).toEqual([{ clear: true }]);
		expect(screen.getByRole('button', { name: 'Clear the log' })).toBeDisabled();
		cleared.resolve(true);
		await expect.poll(() => screen.getByRole('button', { name: 'Clear the log' })).toBeEnabled();
	});
});
