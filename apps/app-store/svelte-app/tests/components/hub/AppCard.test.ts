import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import AppCard from '#lib/components/hub/AppCard.svelte';
import type { AppEntry, Platform } from '#lib/contract/index.js';
import { checkScreen, hub, overlays, toastState } from '#lib/state/index.js';
import {
	app,
	deferred,
	type FakeHost,
	fakeDesktopHost,
	forgetClaudeKey,
	hubInfo
} from '../../fixtures.js';

let host: FakeHost;

const gif = (over: Partial<AppEntry> = {}): AppEntry =>
	app({
		key: 'gif',
		name: 'aGoldenGif',
		desc: 'Screen to GIF',
		repo: 'agoldengif',
		version: '1.2',
		latest: '1.2',
		...over
	});

/** the card of this app, on this platform (the host's `status` answers the same list) */
function card(entry: AppEntry, platform: Platform = 'windows') {
	const info = hubInfo({ platform, apps: [entry] });
	host.handlers.status = () => structuredClone(info);
	hub.receive(structuredClone(info));
	const shown = hub.apps[0];
	if (!shown) throw new Error('no app');
	return render(AppCard, { props: { app: shown } });
}

const buttonNames = (): string[] =>
	screen.getAllByRole('button').map((button) => button.textContent.trim());
const versions = (): HTMLElement => screen.getByText(/Installed:|Newest:|version yet/);

beforeEach(() => {
	host = fakeDesktopHost();
	hub.setView('cards');
	hub.error = null;
	for (const record of [hub.installing, hub.starting, hub.pressed, hub.progress, hub.whatsNew])
		for (const key of Object.keys(record)) Reflect.deleteProperty(record, key);
	overlays.adminQuestion = null;
	toastState.close();
	checkScreen.hide();
	forgetClaudeKey();
	localStorage.clear();
});
afterEach(() => {
	overlays.adminQuestion?.respond(false);
	delete window.HUBW;
});

describe('what it shows', () => {
	test('an installed app on a PC: name, description, status, versions, path and its buttons', () => {
		card(gif({ path: 'C:\\aGolden\\aGoldenGif' }));
		expect(screen.getByText('aGoldenGif')).toBeInTheDocument();
		expect(screen.getByText('Screen to GIF')).toBeInTheDocument();
		expect(screen.getByText('Up to date')).toBeInTheDocument();
		expect(versions()).toHaveTextContent('Installed: 1.2 · newest: 1.2');
		expect(screen.getByText('C:\\aGolden\\aGoldenGif')).toBeInTheDocument();
		expect(buttonNames()).toEqual([
			'Open',
			'Change location',
			'Open folder',
			'Files',
			'Uninstall',
			'GitHub'
		]);
	});

	test('on the phone: no folders and no location to change', () => {
		card(gif({ path: '/data/app' }), 'android');
		expect(buttonNames()).toEqual(['Open', 'Uninstall', 'GitHub']);
	});

	test('an app that cannot be moved has no "Change location"', () => {
		card(gif({ fixedPlace: true }));
		expect(buttonNames()).not.toContain('Change location');
	});

	test('the list view leaves out the description and the path', () => {
		hub.setView('list');
		card(gif({ path: 'C:\\x' }));
		expect(screen.queryByText('Screen to GIF')).toBeNull();
		expect(screen.queryByText('C:\\x')).toBeNull();
	});

	test("an update: highlighted status, Update and ✨ What's new", () => {
		card(gif({ latest: '1.3', updatable: true }));
		expect(screen.getByText('Update available')).toBeInTheDocument();
		expect(versions()).toHaveTextContent('Installed: 1.2 · newest: 1.3');
		expect(buttonNames()).toEqual([
			'Open',
			'Update',
			"✨ What's new",
			'Change location',
			'Uninstall',
			'GitHub'
		]);
	});

	test('not installed, with a version to get: Install, or "I already have it…"', () => {
		card(gif({ installed: false, version: '', latest: '1.3' }));
		expect(screen.getByText('Not installed')).toBeInTheDocument();
		expect(versions()).toHaveTextContent('Newest: 1.3');
		expect(buttonNames()).toEqual(['Install', 'I already have it…', 'GitHub']);
	});

	test('not installed, an app the hub can only point to: Install too', () => {
		card(gif({ installed: false, latest: '', installUrl: 'https://example.com' }));
		expect(buttonNames()).toContain('Install');
	});

	test('not installed, and nothing known about it: no Install', () => {
		card(gif({ installed: false, latest: '' }));
		expect(buttonNames()).not.toContain('Install');
	});

	test('an app this device has no version of: says so, and only GitHub', () => {
		card(gif({ here: false, installed: false, platforms: 'android', latest: '2.0' }));
		expect(screen.getByText('Android only')).toBeInTheDocument();
		expect(versions()).toHaveTextContent('No Windows version yet · newest is 2.0');
		expect(buttonNames()).toEqual(['GitHub']);
	});

	test('why the newest version is unknown shows in its place', () => {
		card(gif({ latest: '', latestError: "Couldn't reach GitHub" }));
		expect(versions()).toHaveTextContent("Installed: 1.2 · Couldn't reach GitHub");
	});

	test('aGoldenHub itself can be updated, not opened or uninstalled', () => {
		card(gif({ key: 'hub', name: 'aGoldenHub', fixedPlace: true, updatable: true }));
		expect(buttonNames()).toEqual(['Update', "✨ What's new", 'GitHub']);
	});

	test('while installing, its progress stands in for the versions', () => {
		card(gif());
		hub.progress.gif = { pct: 40, text: 'Downloading 4 of 10 MB' };
		return expect.poll(() => screen.queryByText('Downloading 4 of 10 MB')).toBeInTheDocument();
	});
});

describe('Open, Stop, Force close', () => {
	test('Open asks the app to open it; meanwhile it shows "Starting…" and cannot be pressed', async () => {
		const answer = deferred();
		host.handlers.open = () => answer.promise;
		card(gif(), 'android');
		await userEvent.click(screen.getByRole('button', { name: 'Open' }));
		expect(host.argsOf('open')).toEqual([{ key: 'gif' }]);
		const starting = screen.getByRole('button', { name: /Starting…/ });
		expect(starting).toBeDisabled();
		expect(starting).toHaveAttribute('aria-busy', 'true');
		answer.resolve({});
		expect(await screen.findByRole('button', { name: 'Open' })).toBeEnabled();
	});

	test('a running app has Stop and Force close instead of Open', () => {
		card(gif({ running: true }));
		expect(buttonNames().slice(0, 2)).toEqual(['Stop', 'Force close']);
		expect(buttonNames()).not.toContain('Open');
	});

	test('a running Windows service cannot be stopped from here', () => {
		card(gif({ running: true, service: true }));
		expect(buttonNames()).not.toContain('Stop');
		expect(buttonNames()).toContain('Open');
	});

	test('Stop says "Stopping…" until the app answers, then Open is back', async () => {
		const answer = deferred();
		host.handlers.stop = () => answer.promise;
		host.handlers.running = () => ({ keys: [] });
		card(gif({ running: true }));
		await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
		expect(host.argsOf('stop')).toEqual([{ key: 'gif' }]);
		expect(screen.getByRole('button', { name: 'Stopping…' })).toBeDisabled();
		expect(screen.getByRole('button', { name: 'Force close' })).toBeEnabled();
		answer.resolve({});
		expect(await screen.findByRole('button', { name: 'Open' })).toBeEnabled();
	});

	test('Force close asks for a forced close', async () => {
		host.handlers.running = () => ({ keys: [] });
		card(gif({ running: true }));
		await userEvent.click(screen.getByRole('button', { name: 'Force close' }));
		expect(host.argsOf('forceClose')).toEqual([{ key: 'gif' }]);
	});
});

describe('Install, Update, Uninstall', () => {
	test('Update installs the new version; the buttons wait while it runs', async () => {
		const answer = deferred();
		host.handlers.install = () => answer.promise;
		card(gif({ latest: '1.3', updatable: true }));
		await userEvent.click(screen.getByRole('button', { name: 'Update' }));
		expect(host.argsOf('install')).toEqual([{ key: 'gif', all: false }]);
		expect(screen.getByRole('button', { name: 'Updating…' })).toBeDisabled();
		expect(screen.getByRole('button', { name: 'Uninstall' })).toBeDisabled();
		answer.resolve({ ok: true });
		await expect.poll(() => hub.installing.gif).toBeUndefined();
	});

	test('Install installs it', async () => {
		const answer = deferred();
		host.handlers.install = () => answer.promise;
		card(gif({ installed: false, latest: '1.3' }));
		await userEvent.click(screen.getByRole('button', { name: 'Install' }));
		expect(host.argsOf('install')).toEqual([{ key: 'gif', all: false }]);
		expect(screen.getByRole('button', { name: 'Installing…' })).toBeDisabled();
		answer.resolve({ ok: true });
		expect(await screen.findByRole('button', { name: 'Install' })).toBeEnabled();
	});

	test('Uninstall asks the app, and cannot be pressed again meanwhile', async () => {
		const answer = deferred();
		host.handlers.uninstall = () => answer.promise;
		card(gif());
		const button = screen.getByRole('button', { name: 'Uninstall' });
		await userEvent.click(button);
		expect(host.argsOf('uninstall')).toEqual([{ key: 'gif' }]);
		expect(button).toBeDisabled();
		answer.resolve({});
		await expect.poll(() => button).toBeEnabled();
	});
});

describe('the other buttons', () => {
	test.each([
		['Open folder', 'install'],
		['Files', 'files']
	])('%s opens the app’s %s folder', async (name, kind) => {
		card(gif({ path: 'C:\\x' }));
		await userEvent.click(screen.getByRole('button', { name }));
		expect(host.argsOf('folder')).toEqual([{ key: 'gif', kind }]);
	});

	test('GitHub opens the app’s page', async () => {
		card(gif());
		await userEvent.click(screen.getByRole('button', { name: 'GitHub' }));
		expect(host.argsOf('link')).toEqual([{ url: 'https://github.com/SirGoldenTaco/agoldengif' }]);
	});

	test('Change location lets you pick the app’s file', async () => {
		card(gif());
		await userEvent.click(screen.getByRole('button', { name: 'Change location' }));
		expect(host.argsOf('locate')).toEqual([{ key: 'gif' }]);
	});
});

describe("✨ What's new", () => {
	test('without a Claude key: says where to add one', async () => {
		card(gif({ latest: '1.3', updatable: true }));
		await userEvent.click(screen.getByRole('button', { name: "✨ What's new" }));
		expect(await screen.findByText(/Add your Claude API key under/)).toHaveTextContent(
			'Add your Claude API key under Settings → Claude to use this.'
		);
	});

	test('Claude’s answer is shown as text: markup in it is never turned into elements', async () => {
		const { container } = card(gif({ latest: '1.3', updatable: true }));
		hub.whatsNew.gif = {
			kind: 'answer',
			version: '1.3',
			atEnd: false,
			blocks: [
				{ kind: 'h4', parts: [{ bold: false, text: 'Highlights' }] },
				{
					kind: 'ul',
					items: [
						[{ bold: true, text: 'Faster' }],
						[{ bold: false, text: '<img src=x onerror="alert(1)">' }]
					]
				}
			]
		};
		expect(await screen.findByText('✨ New in 1.3')).toBeInTheDocument();
		expect(screen.getByRole('heading', { name: 'Highlights' })).toBeInTheDocument();
		const items = within(screen.getByRole('list')).getAllByRole('listitem');
		expect(items.map((item) => item.textContent.trim())).toEqual([
			'Faster',
			'<img src=x onerror="alert(1)">'
		]);
		expect(container.querySelector('img[onerror]')).toBeNull();
	});

	test('a failure shows its reason', async () => {
		card(gif({ latest: '1.3', updatable: true }));
		hub.whatsNew.gif = { kind: 'error', message: 'Claude is busy right now.', atEnd: true };
		expect(await screen.findByText('Claude is busy right now.')).toBeInTheDocument();
	});
});

describe('Run as administrator (Windows)', () => {
	const tool = (over: Partial<AppEntry> = {}) =>
		gif({ key: 'net', name: 'aGoldenNet', adminCan: ['open ports'], ...over });

	test('an app that gains something from it has the switch, showing what is set', () => {
		card(tool({ admin: true }));
		expect(screen.getByRole('checkbox', { name: 'Run as administrator' })).toBeChecked();
	});

	test('an app that gains nothing says so instead', () => {
		card(tool({ adminCan: [] }));
		expect(screen.queryByRole('checkbox', { name: 'Run as administrator' })).toBeNull();
		expect(screen.getByText('Nothing gained from admin!')).toBeInTheDocument();
	});

	test.each([
		['Linux', tool(), 'linux'],
		['a service', tool({ service: true }), 'windows'],
		['an app not installed', tool({ installed: false }), 'windows']
	] as const)('%s: nothing about it', (_, entry, platform) => {
		card(entry, platform);
		expect(screen.queryByRole('checkbox', { name: 'Run as administrator' })).toBeNull();
		expect(screen.queryByText('Nothing gained from admin!')).toBeNull();
	});

	test('turning it on asks first, and the switch stays off until the answer', async () => {
		card(tool());
		const toggle = screen.getByRole('checkbox', { name: 'Run as administrator' });
		await userEvent.click(toggle);
		await expect.poll(() => overlays.adminQuestion?.name).toBe('aGoldenNet');
		expect(toggle).not.toBeChecked();
		expect(host.argsOf('settings')).toEqual([]);
	});

	test('turning it off saves it at once', async () => {
		host.handlers.settings = () => ({ admin: false });
		card(tool({ admin: true }));
		const toggle = screen.getByRole('checkbox', { name: 'Run as administrator' });
		await userEvent.click(toggle);
		expect(host.argsOf('settings')).toEqual([{ admin: { key: 'net', on: false } }]);
		await expect.poll(() => toggle).not.toBeChecked();
		expect(overlays.adminQuestion).toBeNull();
	});
});

describe('Tiles', () => {
	beforeEach(() => {
		hub.setView('tiles');
	});

	test('a closed tile shows its name and status only', () => {
		card(gif());
		expect(screen.getByText('aGoldenGif')).toBeInTheDocument();
		expect(screen.getByText('Up to date')).toBeInTheDocument();
		expect(screen.queryAllByRole('button')).toEqual([]);
	});

	test('a click opens it with its buttons; ✕ closes it', async () => {
		card(gif());
		await userEvent.click(screen.getByText('aGoldenGif'));
		expect(hub.openTile).toBe('gif');
		expect(screen.getByText('Screen to GIF')).toBeInTheDocument();
		expect(buttonNames()).toContain('Open');
		await userEvent.click(screen.getByRole('button', { name: '✕' }));
		expect(hub.openTile).toBe('');
		expect(screen.queryByRole('button', { name: 'Open' })).toBeNull();
	});

	test('a tile set to open as administrator is marked', () => {
		card(gif({ admin: true }));
		expect(screen.getByText('Admin')).toBeInTheDocument();
	});
});
