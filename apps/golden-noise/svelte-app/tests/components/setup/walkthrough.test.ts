import { goBack } from '@agoldenhub/page';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { walkthrough } from '#lib/components/setup/index.js';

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

test('closing the setup marks it done, under the released app’s key', () => {
	walkthrough.start();
	walkthrough.close();
	expect(localStorage.getItem('ag-setup-done')).toBe('1');
});

test('the steps between the welcome and "All set" are Speakers, Display, Updates', () => {
	walkthrough.start();
	expect(walkthrough.steps.map((step) => step.title)).toEqual(['Speakers', 'Display', 'Updates']);
	expect(walkthrough.count).toBe(5);
});

test('Next goes through every screen, and past the last one closes the setup', () => {
	walkthrough.start();
	const titles: (string | undefined)[] = [];
	while (walkthrough.isOpen) {
		titles.push(walkthrough.step?.title);
		walkthrough.next();
	}
	expect(titles).toEqual([undefined, 'Speakers', 'Display', 'Updates', undefined]);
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
