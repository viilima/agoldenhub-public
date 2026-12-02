import { goBack } from '@agoldenhub/page';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { SETUP_DONE_KEY, texts, walkthrough } from '#lib/components/setup/index.js';

// inside the app (a desktop host): its start setup ends with Updates
vi.hoisted(() => {
	window.HUBW = { call: () => Promise.resolve({}) };
});

beforeEach(() => {
	localStorage.clear();
});
afterEach(() => {
	walkthrough.close();
});

test('done is kept under the released app’s key, ag-setup-done', () => {
	expect(SETUP_DONE_KEY).toBe('ag-setup-done');
	expect(walkthrough.doneKey).toBe('ag-setup-done');
});

test('closing the setup marks it done', () => {
	walkthrough.start();
	walkthrough.close();
	expect(localStorage.getItem('ag-setup-done')).toBe('1');
});

test('the language list first, then the steps between the welcome and "All set": Speakers, Display, Updates', () => {
	walkthrough.start();
	expect(walkthrough.isLanguage).toBe(true);
	expect(walkthrough.steps.map((step) => step.title)).toEqual(['Speakers', 'Display', 'Updates']);
	expect(walkthrough.count).toBe(6);
});

test('Next goes through every screen, and past the last one closes the setup', () => {
	walkthrough.start();
	const titles: (string | undefined)[] = [];
	while (walkthrough.isOpen) {
		titles.push(walkthrough.step?.title);
		walkthrough.next();
	}
	expect(titles).toEqual([undefined, undefined, 'Speakers', 'Display', 'Updates', undefined]);
	expect(localStorage.getItem('ag-setup-done')).toBe('1');
});

test('the Back key goes back a screen, then leaves the setup', () => {
	walkthrough.start();
	walkthrough.next();
	expect(goBack()).toBe(true);
	expect(walkthrough.index).toBe(0);
	expect(goBack()).toBe(true);
	expect(walkthrough.isOpen).toBe(false);
});

test('once the setup is closed, the Back key is no longer its', () => {
	walkthrough.start();
	walkthrough.close();
	expect(goBack()).toBe(false);
});

test('it can always open: no step waits', () => {
	expect(walkthrough.canOpen).toBe(true);
});

test('the setup’s words are there', () => {
	expect(Object.keys(texts).length).toBeGreaterThan(0);
});
