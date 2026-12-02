import { describe, expect, test } from 'vitest';
import { emptyHubInfo, parseHubInfo } from '#lib/contract/index.js';

describe('emptyHubInfo', () => {
	test('is the state before the first answer: no platform, everything off, no apps', () => {
		const info = emptyHubInfo();
		expect(info.platform).toBe('');
		expect(info.apps).toEqual([]);
		expect(info.checkedAt).toBe(0);
		expect(info.notify || info.menu || info.root || info.auto || info.hasToken).toBe(false);
	});

	test('gives a fresh object each time (callers mutate it)', () => {
		const a = emptyHubInfo();
		a.apps.push({} as never);
		expect(emptyHubInfo().apps).toEqual([]);
		expect(emptyHubInfo()).not.toBe(emptyHubInfo());
	});
});

describe('parseHubInfo', () => {
	test.each([null, undefined, 'status', 42, true, [], [{ platform: 'windows' }]])(
		'%j is not an answer',
		(raw) => {
			expect(parseHubInfo(raw)).toBeNull();
		}
	);

	test('an empty object becomes the empty info', () => {
		expect(parseHubInfo({})).toEqual(emptyHubInfo());
	});

	test.each(['windows', 'linux', 'android'] as const)('keeps the known platform %s', (platform) => {
		expect(parseHubInfo({ platform })?.platform).toBe(platform);
	});

	test.each(['macos', 'Windows', 1, null])('an unknown platform %j becomes ""', (platform) => {
		expect(parseHubInfo({ platform })?.platform).toBe('');
	});

	test('fills what is missing and drops values of the wrong type', () => {
		const info = parseHubInfo({
			version: 3,
			installDir: 'C:\\apps',
			checkedAt: Number.NaN,
			notify: 1,
			menu: '',
			hasToken: 'yes',
			extra: 'ignored'
		});
		expect(info).toMatchObject({
			version: '',
			installDir: 'C:\\apps',
			checkedAt: 0,
			notify: true,
			menu: false,
			hasToken: true,
			installDefault: ''
		});
		expect(info).not.toHaveProperty('extra');
	});

	test('keeps only app entries that are records with a string key', () => {
		const info = parseHubInfo({
			apps: [{ key: 'a' }, null, 'b', ['c'], { key: 4 }, { name: 'no key' }, { key: 'e' }]
		});
		expect(info?.apps.map((app) => app.key)).toEqual(['a', 'e']);
	});

	test('apps that is not an array gives no apps', () => {
		expect(parseHubInfo({ apps: { key: 'a' } })?.apps).toEqual([]);
	});

	test('a partial app gets defaults for every field', () => {
		const app = parseHubInfo({ apps: [{ key: 'gif', name: 'aGoldenGif', use: 7 }] })?.apps[0];
		expect(app).toEqual({
			key: 'gif',
			name: 'aGoldenGif',
			icon: '',
			desc: '',
			repo: '',
			platforms: 'android',
			onlyOn: '',
			here: false,
			installed: false,
			path: '',
			version: '',
			latest: '',
			latestError: '',
			selfUpdates: false,
			updatable: false,
			installUrl: '',
			installHint: '',
			fixedPlace: false,
			service: false,
			use: 7,
			last: 0,
			running: false,
			admin: false,
			adminCan: []
		});
	});

	test.each([
		['both', 'both'],
		['windows', 'windows'],
		['android', 'android'],
		['linux', 'android'],
		[undefined, 'android']
	])('app platforms %j reads as %s', (platforms, expected) => {
		expect(parseHubInfo({ apps: [{ key: 'a', platforms }] })?.apps[0]?.platforms).toBe(expected);
	});

	test('adminCan keeps only its strings; numbers must be finite', () => {
		const app = parseHubInfo({
			apps: [{ key: 'a', adminCan: ['ports', 3, null, 'drivers'], use: Infinity, last: '5' }]
		})?.apps[0];
		expect(app?.adminCan).toEqual(['ports', 'drivers']);
		expect(app?.use).toBe(0);
		expect(app?.last).toBe(0);
	});

	test('a full answer round-trips through JSON unchanged', () => {
		const info = {
			...emptyHubInfo(),
			platform: 'linux' as const,
			version: '1.4.0',
			checkedAt: 1700000000000,
			apps:
				parseHubInfo({ apps: [{ key: 'a', here: true, installed: true, version: '1.0' }] })?.apps ??
				[]
		};
		expect(parseHubInfo(JSON.parse(JSON.stringify(info)))).toEqual(info);
	});
});
