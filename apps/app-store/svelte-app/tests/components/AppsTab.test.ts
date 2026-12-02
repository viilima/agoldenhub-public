import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import AppsTab from '#lib/components/AppsTab.svelte';
import type { AppEntry, HubInfo } from '#lib/contract/index.js';
import { checkScreen, hub, toastState } from '#lib/state/index.js';
import { app, deferred, type FakeHost, fakeDesktopHost, hubInfo } from '../fixtures.js';

let host: FakeHost;
let status: HubInfo;

function showing(info: HubInfo): void {
	status = info;
	hub.receive(structuredClone(info));
}

const gif = app({ key: 'gif', name: 'aGoldenGif', desc: 'Screen to GIF', use: 1 });
const meme = app({ key: 'meme', name: 'aGoldenMeme', desc: 'Make memes', use: 5 });
const notes = app({ key: 'notes', name: 'aGoldenNotes', installed: false, latest: '1.0' });

/** the app cards in the list, by name */
const listed = (): string[] =>
	Array.from(document.querySelectorAll('#apps .card > .top > b')).map((name) =>
		name.textContent.trim()
	);
const launcher = () => within(document.getElementById('launch') ?? document.body);

beforeEach(() => {
	localStorage.clear();
	host = fakeDesktopHost({ status: () => structuredClone(status) });
	toastState.close();
	checkScreen.hide();
	hub.search = '';
	hub.error = null;
	hub.setView('cards');
	for (const key of Object.keys(hub.pressed)) Reflect.deleteProperty(hub.pressed, key);
	showing(hubInfo({ platform: 'windows', checkedAt: 1, apps: [gif, meme, notes] }));
});
afterEach(() => {
	delete window.HUBW;
});

describe('the list', () => {
	test('"Loading…" until the first list arrives, with no view buttons', () => {
		hub.receive(hubInfo());
		hub.hasList = false;
		render(AppsTab);
		expect(screen.getByText('Loading…')).toBeInTheDocument();
		expect(
			within(screen.getByRole('group', { name: 'How the apps are shown' })).queryAllByRole('button')
		).toEqual([]);
	});

	test('most used first, apps not installed after them', () => {
		render(AppsTab);
		expect(listed()).toEqual(['aGoldenMeme', 'aGoldenGif', 'aGoldenNotes']);
	});

	test('the search keeps apps whose name or description has every word', async () => {
		render(AppsTab);
		const search = screen.getByRole('searchbox', { name: 'Search apps' });
		await userEvent.type(search, 'screen GIF');
		expect(listed()).toEqual(['aGoldenGif']);
		await userEvent.clear(search);
		await userEvent.type(search, 'memes');
		expect(listed()).toEqual(['aGoldenMeme']);
	});

	test('a search that matches nothing says so', async () => {
		render(AppsTab);
		await userEvent.type(screen.getByRole('searchbox', { name: 'Search apps' }), 'Zoom ');
		expect(listed()).toEqual([]);
		expect(screen.getByText('No app matches “zoom”.')).toBeInTheDocument();
	});

	test('Esc in the search box empties it', async () => {
		render(AppsTab);
		const search = screen.getByRole('searchbox', { name: 'Search apps' });
		await userEvent.type(search, 'gif');
		await userEvent.keyboard('{Escape}');
		expect(search).toHaveValue('');
		expect(listed()).toHaveLength(3);
	});

	test('the view buttons switch how the list is shown', async () => {
		render(AppsTab);
		const views = screen.getByRole('group', { name: 'How the apps are shown' });
		await userEvent.click(within(views).getByRole('button', { name: 'List' }));
		expect(hub.view).toBe('list');
		expect(within(views).getByRole('button', { name: 'List' })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
	});

	test('why the list could not be loaded shows above it', async () => {
		render(AppsTab);
		expect(screen.queryByText('offline')).toBeNull();
		hub.error = 'offline';
		expect(await screen.findByText('offline')).toBeVisible();
	});

	test.each([
		['windows', 'Press Check for updates to see what you can install.'],
		['android', 'Pull down to see what you can install.']
	] as const)(
		'nothing asked of GitHub yet (%s): says how to see what there is',
		(platform, hint) => {
			showing(hubInfo({ platform, apps: [app({ key: 'gif', latest: '' })] }));
			render(AppsTab);
			expect(screen.getByText(hint)).toBeInTheDocument();
		}
	);
});

describe('Tiles', () => {
	beforeEach(() => {
		hub.setView('tiles');
	});

	test('Esc closes an open tile', async () => {
		render(AppsTab);
		await userEvent.click(screen.getByText('aGoldenGif', { selector: '#apps b' }));
		expect(hub.openTile).toBe('gif');
		await userEvent.keyboard('{Escape}');
		expect(hub.openTile).toBe('');
	});

	test('a click on the dimmed page behind it closes it', async () => {
		render(AppsTab);
		await userEvent.click(screen.getByText('aGoldenGif', { selector: '#apps b' }));
		const back = document.getElementById('tileBack');
		expect(back).toBeVisible();
		if (back) await userEvent.click(back);
		expect(hub.openTile).toBe('');
		expect(back).not.toBeVisible();
	});
});

describe('the launcher tiles at the top', () => {
	test('one per installed app, running first; a tap opens it', async () => {
		const answer = deferred();
		host.handlers.open = () => answer.promise;
		showing(
			hubInfo({
				platform: 'android',
				apps: [gif, { ...meme, running: true }, notes, app({ key: 'hub', name: 'aGoldenHub' })]
			})
		);
		render(AppsTab);
		const tiles = launcher().getAllByRole('button');
		expect(tiles.map((tile) => tile.textContent.trim())).toEqual(['aGoldenMeme', 'aGoldenGif']);
		expect(tiles[0]).toHaveAttribute('title', 'aGoldenMeme is running: bring it up');
		await userEvent.click(launcher().getByRole('button', { name: /aGoldenGif/ }));
		expect(host.argsOf('open')).toEqual([{ key: 'gif' }]);
		expect(launcher().getByRole('button', { name: /Starting…/ })).toBeDisabled();
		answer.resolve({});
	});
});

describe('the "updates ready" bar', () => {
	const updatable = (entry: AppEntry): AppEntry => ({ ...entry, latest: '9', updatable: true });

	test('hidden while there is nothing to update', () => {
		render(AppsTab);
		expect(screen.queryByRole('button', { name: 'Update all' })).toBeNull();
	});

	test('counts and names the updates', () => {
		showing(hubInfo({ platform: 'windows', apps: [updatable(gif), updatable(meme), notes] }));
		render(AppsTab);
		expect(screen.getByText('⬆️ 2 updates ready')).toBeInTheDocument();
		expect(screen.getByText('aGoldenGif, aGoldenMeme')).toBeInTheDocument();
	});

	test('Update all installs each one, the button held until done', async () => {
		showing(hubInfo({ platform: 'windows', apps: [updatable(gif)] }));
		const answer = deferred();
		host.handlers.install = () => answer.promise;
		render(AppsTab);
		expect(screen.getByText('⬆️ 1 update ready')).toBeInTheDocument();
		await userEvent.click(screen.getByRole('button', { name: 'Update all' }));
		expect(host.argsOf('install')).toEqual([{ key: 'gif', all: true }]);
		expect(screen.getByRole('button', { name: 'Update all' })).toBeDisabled();
		status = hubInfo({ platform: 'windows', apps: [gif] });
		answer.resolve({ ok: true });
		await expect.poll(() => screen.queryByRole('button', { name: 'Update all' })).toBeNull();
	});
});
