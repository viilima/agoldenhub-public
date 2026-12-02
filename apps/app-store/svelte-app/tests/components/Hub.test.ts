import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import Hub from '#lib/components/Hub.svelte';
import { checkScreen, hub, tabs } from '#lib/state/index.js';
import { app, type FakeHost, fakeDesktopHost, hubInfo } from '../fixtures.js';

// The whole screen against a fake desktop app: what a start looks like, end to end.

let host: FakeHost;

const status = () =>
	hubInfo({
		platform: 'linux',
		version: '1.4.0',
		checkedAt: Date.now(),
		apps: [
			app({ key: 'gif', name: 'aGoldenGif', latest: '1.3', updatable: true }),
			app({ key: 'meme', name: 'aGoldenMeme' })
		]
	});

beforeEach(() => {
	vi.stubGlobal('scrollTo', vi.fn());
	localStorage.clear();
	localStorage.setItem('ag-setup-done', '1'); // the start setup has its own tests
	checkScreen.hide();
	tabs.show('apps');
	hub.receive(hubInfo());
	hub.hasList = false;
	host = fakeDesktopHost({ status, running: () => ({ keys: [] }) });
});
afterEach(() => {
	vi.unstubAllGlobals();
	delete window.HUBW;
});

test('starts by asking for the status and shows the list it answers', async () => {
	render(Hub);
	expect(await screen.findByText('⬆️ 1 update ready')).toBeInTheDocument();
	expect(host.argsOf('status')[0]).toEqual({ fresh: false });
	expect(screen.getByText('Last checked just now.')).toBeInTheDocument();
	expect(screen.getByText('v1.4')).toBeInTheDocument();
});

test('the list from last time shows before the answer comes', () => {
	localStorage.setItem(
		'hub.last',
		JSON.stringify(hubInfo({ platform: 'linux', apps: [app({ key: 'old', name: 'aGoldenOld' })] }))
	);
	host.handlers.status = () => new Promise(() => {}); // never answers
	render(Hub);
	expect(screen.getAllByText('aGoldenOld').length).toBeGreaterThan(0);
});

test('the Settings tab shows the settings, Back returns to the apps', async () => {
	render(Hub);
	await screen.findByText('⬆️ 1 update ready');
	await userEvent.click(
		within(screen.getByRole('group', { name: 'Screens' })).getByRole('button', { name: 'Settings' })
	);
	expect(screen.getByText('Tell me about updates')).toBeVisible();
	expect(screen.getByText('⬆️ 1 update ready')).not.toBeVisible();
	expect(window.agBack?.()).toBe(true);
	await expect.poll(() => screen.getByText('⬆️ 1 update ready')).toBeVisible();
});

test('a status that fails shows why', async () => {
	host.handlers.status = () => {
		throw new Error('main process gone');
	};
	render(Hub);
	expect(await screen.findByText('main process gone')).toBeVisible();
});

test('coming back to the window checks which apps are open', async () => {
	render(Hub);
	await screen.findByText('⬆️ 1 update ready');
	const before = host.argsOf('running').length;
	window.dispatchEvent(new FocusEvent('focus'));
	await expect.poll(() => host.argsOf('running').length).toBe(before + 1);
});

test('the page coming into view checks too; going out of view does not', async () => {
	render(Hub);
	await screen.findByText('⬆️ 1 update ready');
	vi.spyOn(document, 'hasFocus').mockReturnValue(true);
	const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
	const before = host.argsOf('running').length;
	document.dispatchEvent(new Event('visibilitychange'));
	visibility.mockReturnValue('visible');
	document.dispatchEvent(new Event('visibilitychange'));
	await expect.poll(() => host.argsOf('running').length).toBe(before + 1);
	vi.restoreAllMocks();
});
