import { afterEach, expect, test, vi } from 'vitest';
import { HUB_URL, openHub, otherApps } from '../src/hub-apps.js';

afterEach(() => {
	vi.unstubAllGlobals();
});

test('entries that aren’t apps, and the ones left out, are left out', () => {
	expect(
		otherApps(
			[
				null,
				'x',
				{ key: 'a', name: '' },
				{ key: 'hub', name: 'aGoldenHub' },
				{ key: 't', name: 'aGoldenTimer', icon: '⏱', desc: 'Timers' }
			],
			['hub']
		)
	).toEqual([{ icon: '⏱', title: 'aGoldenTimer', line: 'Timers' }]);
	expect(otherApps({}, [])).toEqual([]);
});

test('aGoldenHub’s page is its public repository, opened outside the app', () => {
	expect(HUB_URL).toBe('https://github.com/SirGoldenTaco/agoldenhub-public');
	const open = vi.fn();
	vi.stubGlobal('open', open);
	openHub();
	expect(open).toHaveBeenCalledWith(HUB_URL, '_blank', 'noopener');
});
