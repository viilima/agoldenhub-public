// The whole screen, as both hosts show it: the Apps tab lists what the host's `status` says, the Settings tab opens,
// and a theme picked there stays after a restart.
import { $, browser, expect } from '@wdio/globals';
import { app, hubInfo } from '../data.js';
import { hostCalls, openHub } from './host.js';

const status = () =>
	hubInfo({
		platform: 'linux',
		version: '1.4.0',
		checkedAt: Date.now(),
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

/** a button by its text inside the button group with this aria-label (the tabs, the theme picker) */
const groupButton = (group: string, text: string) =>
	$(`[aria-label="${group}"]`).$(`button=${text}`);

describe('aGoldenHub page', () => {
	beforeEach(async () => {
		await openHub({ status: status(), running: { keys: [] } });
	});

	it('asks the host for its status', async () => {
		await expect($('b*=update ready')).toBeDisplayed();
		expect(await hostCalls()).toContain('status');
	});

	it('lists every app the host sends', async () => {
		for (const name of ['aGoldenGif', 'aGoldenMeme', 'aGoldenTimer'])
			await expect($(`b=${name}`)).toBeDisplayed();
	});

	it('counts the apps with an update', async () => {
		await expect($('b*=update ready')).toHaveText('⬆️ 1 update ready');
	});

	it('opens the Settings tab', async () => {
		await groupButton('Screens', 'Settings').click();
		await expect(groupButton('Screens', 'Settings')).toHaveAttribute('aria-pressed', 'true');
		await expect($('[aria-label="Theme"]')).toBeDisplayed();
	});

	for (const [label, name] of [
		['Dark', 'dark'],
		['Light', 'light'],
		['AMOLED', 'amoled']
	] as const)
		it(`keeps the ${label} theme after a restart`, async () => {
			await groupButton('Screens', 'Settings').click();
			await groupButton('Theme', label).click();
			await expect($('html')).toHaveAttribute('data-agtheme', name);
			// saved, and given Chrome time to commit it: headless Chrome under load can drop a localStorage write
			// that a reload follows right away (not the app's doing: a real restart is seconds later)
			await browser.waitUntil(
				async () => (await browser.execute(() => localStorage.getItem('agolden-theme'))) === name
			);
			await browser.pause(500);
			await browser.refresh();
			await expect($('html')).toHaveAttribute('data-agtheme', name);
		});
});
