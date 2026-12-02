import { expect, test } from 'vitest';
import { HUB_URL, OTHER_APPS, otherApps } from '#lib/components/hub/apps.js';

test('the other apps come from aGoldenHub’s catalog, without the hub and without aGoldenNoise', () => {
	expect(OTHER_APPS.length).toBeGreaterThan(5);
	expect(OTHER_APPS.map((a) => a.title)).not.toContain('aGoldenNoise');
	expect(OTHER_APPS.map((a) => a.title)).not.toContain('aGoldenHub');
	expect(OTHER_APPS.every((a) => a.title && a.line)).toBe(true);
});

test('entries that aren’t apps are left out', () => {
	expect(
		otherApps([
			null,
			'x',
			{ key: 'a', name: '' },
			{ key: 'hub', name: 'aGoldenHub' },
			{ key: 't', name: 'aGoldenTimer', icon: '⏱', desc: 'Timers' }
		])
	).toEqual([{ icon: '⏱', title: 'aGoldenTimer', line: 'Timers' }]);
	expect(otherApps({})).toEqual([]);
});

test('aGoldenHub’s page is its public repository', () => {
	expect(HUB_URL).toBe('https://github.com/SirGoldenTaco/agoldenhub-public');
});
