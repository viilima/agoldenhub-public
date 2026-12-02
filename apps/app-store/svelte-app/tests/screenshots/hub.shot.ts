import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Hub from '#lib/components/Hub.svelte';
import { checkScreen, hub, tabs, theme } from '#lib/state/index.js';
import { app, fakeDesktopHost, hubInfo } from '../fixtures.js';

// Every tab of the screen against a fake desktop app, once per theme. A fixed time keeps "Last checked just now" the same.

const NOW = new Date('2026-01-15T12:00:00Z');

const status = () =>
	hubInfo({
		platform: 'linux',
		version: '1.4.0',
		checkedAt: NOW.getTime(),
		apps: [
			app({ key: 'gif', name: 'aGoldenGif', desc: 'Make GIFs', latest: '1.3', updatable: true }),
			app({ key: 'meme', name: 'aGoldenMeme', desc: 'Make memes' }),
			app({
				key: 'timer',
				name: 'aGoldenTimer',
				desc: 'A timer',
				installed: false,
				version: '',
				latest: '2.0'
			})
		]
	});

beforeEach(() => {
	vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
	localStorage.clear();
	localStorage.setItem('ag-setup-done', '1'); // the start setup would cover the screen
	checkScreen.hide();
	tabs.show('apps');
	hub.receive(hubInfo());
	hub.hasList = false;
	fakeDesktopHost({ status, running: () => ({ keys: [] }) });
});
afterEach(() => {
	vi.useRealTimers();
	delete window.HUBW;
});

describe.each([
	['apps', 'apps'],
	['set', 'settings']
] as const)('%s tab', (tab, label) => {
	test.each(['dark', 'light', 'amoled'] as const)('%s theme', async (name) => {
		theme.set(name);
		tabs.show(tab);
		const screen = await render(Hub);
		await expect.element(screen.getByText('⬆️ 1 update ready')).toBeInTheDocument();
		// let the theme's colour transitions finish: a shot taken in the middle blends two themes
		await new Promise((resolve) => setTimeout(resolve, 500));
		await expect(document.body).toMatchScreenshot(`hub-${label}-${name}`);
	});
});
