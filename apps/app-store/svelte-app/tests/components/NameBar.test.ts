import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import NameBar from '#lib/components/NameBar.svelte';
import { checkScreen, hub } from '#lib/state/index.js';
import { type FakeHost, fakeDesktopHost, hubInfo } from '../fixtures.js';

let host: FakeHost;

const checkButton = () => screen.queryByRole('button', { name: /Check|Checking/ });

beforeEach(() => {
	checkScreen.hide();
	hub.receive(hubInfo({ platform: 'windows', version: '1.4.0' }));
	host = fakeDesktopHost({ status: () => hubInfo({ platform: 'windows', version: '1.4.0' }) });
});
afterEach(() => {
	vi.restoreAllMocks();
	delete window.HUBW;
});

test('the version, short', () => {
	render(NameBar);
	expect(screen.getByText('v1.4')).toBeVisible();
});

test('before the first answer: no version yet', () => {
	hub.receive(hubInfo());
	hub.hasList = false;
	const { container } = render(NameBar);
	expect(screen.queryByText(/^v\d/)).toBeNull();
	expect(container.querySelector('#version-bar')?.textContent).toBe(' ');
});

test('a version that is not a number is said in full on the line under it', () => {
	hub.receive(hubInfo({ platform: 'windows', version: 'dev-build' }));
	render(NameBar);
	expect(screen.getByText('aGoldenHub dev-build')).toBeVisible();
});

test.each([
	['Mozilla/5.0 (Windows NT 10.0) Electron/30.0.0', 'Windows'],
	['Mozilla/5.0 (X11; Linux x86_64) Electron/30.0.0', 'Linux'],
	['Mozilla/5.0 (Linux; Android 14; wv)', 'Android'],
	['Mozilla/5.0 (X11; Linux x86_64) Firefox/130.0', 'Web']
])('user agent %s: says %s', (userAgent, platform) => {
	vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
	render(NameBar);
	expect(screen.getByText(platform, { selector: '.platform' })).toBeInTheDocument();
});

test('"Check for updates" checks, and cannot be pressed again meanwhile', async () => {
	render(NameBar);
	await userEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
	expect(host.argsOf('status')).toEqual([{ fresh: true }]);
	expect(screen.getByRole('button', { name: 'Checking for updates…' })).toBeDisabled();
});

test('a phone has no button: it pulls down instead', () => {
	hub.receive(hubInfo({ platform: 'android', version: '1.4' }));
	render(NameBar);
	expect(checkButton()).toBeNull();
	expect(screen.getByText('Pull down to check for updates')).toBeVisible();
});
