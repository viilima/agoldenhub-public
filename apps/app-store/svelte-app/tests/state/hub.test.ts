import { emptyHubInfo, type HubInfo } from '#lib/contract/index.js';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { app } from '../fixtures.js';

// the store reads the saved view when it loads: each test gets a fresh one
const load = async () => (await import('#lib/state/hub.svelte.js')).hub;
const info = (over: Partial<HubInfo> = {}): HubInfo => ({ ...emptyHubInfo(), ...over });

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});

describe('view', () => {
	test('Cards until one is chosen; the choice is kept', async () => {
		const hub = await load();
		expect(hub.view).toBe('cards');
		hub.setView('tiles');
		expect(hub.view).toBe('tiles');
		expect(localStorage.getItem('hub.view')).toBe('tiles');
		vi.resetModules();
		expect((await load()).view).toBe('tiles');
	});

	test('a saved view that is not one falls back to Cards', async () => {
		localStorage.setItem('hub.view', 'carousel');
		expect((await load()).view).toBe('cards');
	});

	test('switching views closes an open tile', async () => {
		const hub = await load();
		hub.showTile('gif');
		expect(hub.openTile).toBe('gif');
		hub.setView('list');
		expect(hub.openTile).toBe('');
		hub.showTile('gif');
		hub.closeTile();
		expect(hub.openTile).toBe('');
	});
});

describe('receive', () => {
	test('takes the answer and its apps, and marks the list drawn', async () => {
		const hub = await load();
		expect(hub.hasList).toBe(false);
		hub.receive(info({ platform: 'windows', apps: [app({ key: 'a' })] }));
		expect(hub.hasList).toBe(true);
		expect(hub.status.platform).toBe('windows');
		expect(hub.find('a')?.key).toBe('a');
		expect(hub.find('b')).toBeUndefined();
	});

	test('an open tile whose app is gone closes; one still there stays', async () => {
		const hub = await load();
		hub.receive(info({ apps: [app({ key: 'a' }), app({ key: 'b' })] }));
		hub.showTile('a');
		hub.receive(info({ apps: [app({ key: 'a' })] }));
		expect(hub.openTile).toBe('a');
		hub.receive(info({ apps: [app({ key: 'b' })] }));
		expect(hub.openTile).toBe('');
	});

	test('"What\'s new" added at the end of a card moves to its place', async () => {
		const hub = await load();
		hub.whatsNew.a = { kind: 'reading', atEnd: true };
		hub.receive(info({ apps: [app({ key: 'a' })] }));
		expect(hub.whatsNew).toMatchObject({ a: { atEnd: false } });
	});
});

describe('derived lists', () => {
	test('query: the search trimmed and lower case, filtering the list', async () => {
		const hub = await load();
		hub.receive(
			info({ apps: [app({ key: 'gif', name: 'aGoldenGif' }), app({ key: 'meme', name: 'Meme' })] })
		);
		hub.search = '  GIF ';
		expect(hub.query).toBe('gif');
		expect(hub.listedApps.map((entry) => entry.key)).toEqual(['gif']);
	});

	test('updatable and launcherApps follow the apps', async () => {
		const hub = await load();
		hub.receive(
			info({
				platform: 'windows',
				apps: [
					app({ key: 'a', updatable: true }),
					app({ key: 'b' }),
					app({ key: 'hub', updatable: true }),
					app({ key: 'c', installed: false })
				]
			})
		);
		expect(hub.updatable.map((entry) => entry.key)).toEqual(['a', 'hub']);
		expect(hub.launcherApps.map((entry) => entry.key)).toEqual(['a', 'b']);
		const b = hub.find('b');
		if (b) b.running = true;
		expect(hub.launcherApps.map((entry) => entry.key)).toEqual(['b', 'a']);
	});

	test('nothingAsked: apps, but no check and no versions or errors from GitHub', async () => {
		const hub = await load();
		expect(hub.nothingAsked).toBe(false);
		hub.receive(info({ apps: [app({ latest: '' })] }));
		expect(hub.nothingAsked).toBe(true);
		hub.receive(info({ apps: [app({ latest: '', latestError: 'offline' })] }));
		expect(hub.nothingAsked).toBe(false);
		hub.receive(info({ checkedAt: 1, apps: [app({ latest: '' })] }));
		expect(hub.nothingAsked).toBe(false);
	});

	test('checkedText follows the clock', async () => {
		const hub = await load();
		expect(hub.checkedText).toBe('');
		hub.receive(info({ checkedAt: 1_000_000 }));
		hub.now = 1_000_000 + 5 * 60_000;
		expect(hub.checkedText).toBe('Last checked 5 min ago.');
		hub.now = 1_000_000 + 2 * 3_600_000;
		expect(hub.checkedText).toBe('Last checked 2 h ago.');
	});
});

describe('version and versionLine', () => {
	test.each([
		['v1.4.0', 'windows', '1.4', ''],
		['1.4.2', 'linux', '1.4.2', ''],
		['2.0.0', 'windows', '2', ''],
		['1.4', 'android', '1.4', 'Pull down to check for updates'],
		['dev-build', 'windows', '', 'aGoldenHub dev-build'],
		['dev', 'android', '', 'aGoldenHub dev · pull down to check for updates'],
		['7', 'windows', '', 'aGoldenHub 7']
	] as const)('%s on %s: version %j, line %j', async (version, platform, short, line) => {
		const hub = await load();
		hub.receive(info({ version, platform }));
		expect(hub.version).toBe(short);
		expect(hub.versionLine).toBe(line);
	});
});
