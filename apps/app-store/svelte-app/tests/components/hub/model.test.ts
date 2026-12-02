import { describe, expect, test } from 'vitest';
import {
	VIEWS,
	adminApplies,
	ago,
	appIconUrl,
	appStatus,
	isDesktop,
	launcherOrder,
	listOrder,
	versionLine
} from '#lib/components/hub/model.js';
import { app } from '../../fixtures.js';

const keys = (apps: { key: string }[]): string[] => apps.map((entry) => entry.key);

describe('ago', () => {
	const now = 1_700_000_000_000;
	test.each([
		[0, 'never'],
		[now, 'just now'],
		[now - 89_000, 'just now'],
		[now + 60_000, 'just now'],
		[now - 90_000, '1 min ago'],
		[now - 59 * 60_000, '59 min ago'],
		[now - 3_600_000, '1 h ago'],
		[now - 23.9 * 3_600_000, '23 h ago']
	])('%d -> %s', (time, expected) => {
		expect(ago(time, now)).toBe(expected);
	});

	test('a day or more: the date', () => {
		const time = now - 86_400_000;
		expect(ago(time, now)).toBe(new Date(time).toLocaleDateString());
	});
});

test('isDesktop: Windows and Linux only', () => {
	expect(isDesktop('windows')).toBe(true);
	expect(isDesktop('linux')).toBe(true);
	expect(isDesktop('android')).toBe(false);
	expect(isDesktop('')).toBe(false);
});

test('VIEWS: the four views, Cards first', () => {
	expect(VIEWS.map((view) => view.value)).toEqual(['cards', 'grid', 'list', 'tiles']);
});

test('appIconUrl: the bundled icon, or undefined', () => {
	expect(appIconUrl('hub')).toEqual(expect.any(String));
	expect(appIconUrl('no-such-app')).toBeUndefined();
});

describe('appStatus', () => {
	test('trusts the host’s updatable flag', () => {
		expect(appStatus(app({ updatable: true }), 'windows')).toEqual({
			kind: 'update',
			label: 'Update available',
			pill: 'update'
		});
		// even when the versions look equal
		expect(appStatus(app({ updatable: true, latest: '1.0' }), 'windows').kind).toBe('update');
	});

	test('up to date needs both versions, else just "Installed"', () => {
		expect(appStatus(app(), 'windows')).toEqual({
			kind: 'upToDate',
			label: 'Up to date',
			pill: 'ok'
		});
		expect(appStatus(app({ latest: '' }), 'windows')).toEqual({
			kind: 'unknown',
			label: 'Installed',
			pill: 'ok'
		});
		expect(appStatus(app({ version: '' }), 'windows').kind).toBe('unknown');
	});

	test('self-updating apps are just installed, even with updatable set', () => {
		expect(appStatus(app({ selfUpdates: true, updatable: true }), 'windows')).toEqual({
			kind: 'selfUpdating',
			label: 'Installed',
			pill: 'ok'
		});
	});

	test('not installed', () => {
		expect(appStatus(app({ installed: false }), 'windows')).toEqual({
			kind: 'notInstalled',
			label: 'Not installed',
			pill: ''
		});
	});

	test.each([
		[{ platforms: 'android' as const }, 'windows' as const, 'Android only'],
		[{ platforms: 'windows' as const }, 'android' as const, 'Windows only'],
		[{ platforms: 'windows' as const, onlyOn: 'Ubuntu only' }, 'linux' as const, 'Ubuntu only'],
		// onlyOn is a Linux thing: elsewhere the platforms say it
		[{ platforms: 'android' as const, onlyOn: 'Ubuntu only' }, 'windows' as const, 'Android only'],
		[{ platforms: 'android' as const }, 'linux' as const, 'Android only']
	])('an app not here (%j on %s) says %s', (over, platform, label) => {
		expect(appStatus(app({ here: false, ...over }), platform)).toEqual({
			kind: 'otherDevice',
			label,
			pill: ''
		});
	});
});

describe('launcherOrder', () => {
	test('only installed apps here, never the hub itself', () => {
		const order = launcherOrder([
			app({ key: 'a' }),
			app({ key: 'hub' }),
			app({ key: 'gone', installed: false }),
			app({ key: 'phone', here: false })
		]);
		expect(keys(order)).toEqual(['a']);
	});

	test('running first, then most recently opened, then list order', () => {
		const order = launcherOrder([
			app({ key: 'old', last: 100 }),
			app({ key: 'never1' }),
			app({ key: 'runOld', running: true, last: 1 }),
			app({ key: 'recent', last: 500 }),
			app({ key: 'runNew', running: true, last: 900 }),
			app({ key: 'never2' })
		]);
		expect(keys(order)).toEqual(['runNew', 'runOld', 'recent', 'old', 'never1', 'never2']);
	});

	test('does not reorder its input', () => {
		const input = [app({ key: 'a' }), app({ key: 'b', running: true })];
		launcherOrder(input);
		expect(keys(input)).toEqual(['a', 'b']);
	});
});

describe('listOrder', () => {
	test('puts the hub first, then updates', () => {
		const order = listOrder(
			[app({ key: 'a' }), app({ key: 'b', updatable: true }), app({ key: 'hub' })],
			'windows',
			''
		);
		expect(keys(order)).toEqual(['hub', 'b', 'a']);
	});

	test('the whole ranking: hub, running, update, installed, not installed, other device', () => {
		const order = listOrder(
			[
				app({ key: 'na', here: false, platforms: 'android' }),
				app({ key: 'none', installed: false }),
				app({ key: 'self', selfUpdates: true }),
				app({ key: 'ok' }),
				app({ key: 'upd', updatable: true }),
				app({ key: 'run', running: true }),
				app({ key: 'hub', updatable: true })
			],
			'windows',
			''
		);
		expect(keys(order)).toEqual(['hub', 'run', 'upd', 'self', 'ok', 'none', 'na']);
	});

	test('a "running" app that is not installed does not jump ahead', () => {
		const order = listOrder(
			[app({ key: 'ok' }), app({ key: 'ghost', running: true, installed: false })],
			'windows',
			''
		);
		expect(keys(order)).toEqual(['ok', 'ghost']);
	});

	test('inside a group: most used first, then list order', () => {
		const order = listOrder(
			[app({ key: 'a', use: 1 }), app({ key: 'b' }), app({ key: 'c', use: 5 }), app({ key: 'd' })],
			'windows',
			''
		);
		expect(keys(order)).toEqual(['c', 'a', 'b', 'd']);
	});

	test('the query keeps apps whose name or description hold every word', () => {
		const apps = [
			app({ key: 'gif', name: 'aGoldenGif', desc: 'Make GIFs from video' }),
			app({ key: 'meme', name: 'aGoldenMeme', desc: 'Make memes' }),
			app({ key: 'noise', name: 'aGoldenNoise', desc: '' })
		];
		expect(keys(listOrder(apps, 'windows', 'make'))).toEqual(['gif', 'meme']);
		expect(keys(listOrder(apps, 'windows', 'make video'))).toEqual(['gif']);
		expect(keys(listOrder(apps, 'windows', 'goldennoise'))).toEqual(['noise']);
		expect(keys(listOrder(apps, 'windows', 'zzz'))).toEqual([]);
	});

	test('the query is expected trimmed and lower case already', () => {
		const apps = [app({ key: 'gif', name: 'aGoldenGif' })];
		expect(keys(listOrder(apps, 'windows', 'gif'))).toEqual(['gif']);
		expect(keys(listOrder(apps, 'windows', 'GIF'))).toEqual([]);
	});
});

describe('versionLine', () => {
	const text = (parts: { text: string; tag: string }[]): string =>
		parts.map((part) => (part.tag ? `[${part.tag}:${part.text}]` : part.text)).join('');

	test.each([
		['windows' as const, 'No Windows version yet · newest is [b:1.3]'],
		['linux' as const, 'No Linux version yet · newest is [b:1.3]'],
		['android' as const, 'No Android version yet · newest is [b:1.3]'],
		['' as const, 'No Android version yet · newest is [b:1.3]']
	])('not here, on %s', (platform, expected) => {
		expect(text(versionLine(app({ here: false, latest: 'v1.3.0' }), platform))).toBe(expected);
	});

	test('not here, newest unknown', () => {
		expect(text(versionLine(app({ here: false, latest: '' }), 'windows'))).toBe(
			'No Windows version yet'
		);
	});

	test('installed: its version, then the newest, tidied', () => {
		expect(text(versionLine(app({ version: 'v1.2.0', latest: '1.3.0' }), 'windows'))).toBe(
			'Installed: [b:1.2] · newest: [b:1.3]'
		);
	});

	test('installed, version unknown, newest failed: the error in red', () => {
		expect(
			text(versionLine(app({ version: '', latest: '', latestError: 'rate limited' }), 'windows'))
		).toBe('Installed: [b:version unknown] · [bad:rate limited]');
	});

	test('installed, nothing known about the newest', () => {
		expect(text(versionLine(app({ latest: '' }), 'windows'))).toBe('Installed: [b:1.0]');
	});

	test('installed and self-updating says so instead of the newest', () => {
		expect(text(versionLine(app({ selfUpdates: true, latest: '2.0' }), 'windows'))).toBe(
			'Installed: [b:1.0] · updates itself when you open it'
		);
	});

	test('not installed: the newest, or the error, or the install hint for self-updating apps', () => {
		const notInstalled = app({ installed: false, version: '' });
		expect(text(versionLine({ ...notInstalled, latest: '2.0.0' }, 'windows'))).toBe(
			'Newest: [b:2.0]'
		);
		expect(
			text(versionLine({ ...notInstalled, latest: '', latestError: 'offline' }, 'windows'))
		).toBe('[bad:offline]');
		expect(
			text(
				versionLine(
					{ ...notInstalled, latest: '', selfUpdates: true, installHint: 'From the store' },
					'windows'
				)
			)
		).toBe('From the store');
		expect(versionLine({ ...notInstalled, latest: '' }, 'windows')).toEqual([]);
	});
});

describe('adminApplies', () => {
	test('installed Windows apps that are not the hub or a service', () => {
		expect(adminApplies(app(), 'windows')).toBe(true);
		expect(adminApplies(app(), 'linux')).toBe(false);
		expect(adminApplies(app(), 'android')).toBe(false);
		expect(adminApplies(app({ installed: false }), 'windows')).toBe(false);
		expect(adminApplies(app({ key: 'hub' }), 'windows')).toBe(false);
		expect(adminApplies(app({ service: true }), 'windows')).toBe(false);
	});
});
