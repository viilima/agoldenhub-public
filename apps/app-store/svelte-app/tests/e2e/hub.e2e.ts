// The whole screen, as both hosts show it: the Apps tab lists what the host's `status` says, the Settings tab opens,
// a theme picked there stays after a restart, and the update log's pop-up keeps the keyboard inside it.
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
			await browser.refresh();
			await expect($('html')).toHaveAttribute('data-agtheme', name);
		});

	describe('the update log pop-up', () => {
		const show = () => $('button=Show the update log');
		/** where the focus is: in the open dialog, on the page behind it, or nowhere on the page (browser UI) */
		const focusIs = () =>
			browser.execute(() => {
				const focused = document.activeElement;
				if (document.querySelector('dialog[open]')?.contains(focused)) return 'dialog';
				return focused && focused !== document.body ? 'page' : 'none';
			});

		beforeEach(async () => {
			await groupButton('Screens', 'Settings').click();
			await show().click();
			await expect($('dialog[open]')).toBeDisplayed();
		});

		it('moves the focus inside when it opens', async () => {
			expect(await focusIs()).toBe('dialog');
		});

		it('keeps Tab and Shift+Tab inside while open', async () => {
			for (const keys of [['Tab'], ['Shift', 'Tab']])
				for (let i = 0; i < 6; i++) {
					await browser.keys(keys);
					expect(await focusIs()).not.toBe('page');
				}
		});

		it('closes on Escape and gives the focus back to its button', async () => {
			await browser.keys('Escape');
			await expect($('dialog')).not.toBeExisting();
			await expect(show()).toBeFocused();
		});

		it('closes on a click outside the box', async () => {
			// the top-left corner is backdrop: the box keeps 16px clear of every edge
			await browser
				.action('pointer')
				.move({ x: 5, y: 5, origin: 'viewport' })
				.down()
				.up()
				.perform();
			await expect($('dialog')).not.toBeExisting();
		});
	});
});
