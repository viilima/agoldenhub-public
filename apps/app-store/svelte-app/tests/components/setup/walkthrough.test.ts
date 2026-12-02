import { afterEach, beforeAll, beforeEach, expect, test } from 'vitest';
import { installHostApi } from '#lib/host.js';
import { hub } from '#lib/state/index.js';
import { SETUP_DONE_KEY, walkthrough } from '#lib/components/setup/walkthrough.js';

beforeAll(() => {
	installHostApi(); // window.agBack
});
beforeEach(() => {
	localStorage.clear();
	hub.hasList = true;
	hub.error = null;
});
afterEach(() => {
	walkthrough.close();
});

test('the hub’s steps, between the welcome and "All set"', () => {
	walkthrough.start();
	expect(walkthrough.steps.map((step) => step.title)).toEqual([
		'General',
		'Claude',
		'Display',
		'Updates'
	]);
});

test('done is kept under ag-setup-done', () => {
	expect(SETUP_DONE_KEY).toBe('ag-setup-done');
	walkthrough.start();
	walkthrough.close();
	expect(localStorage.getItem('ag-setup-done')).toBe('1');
});

test('the phone’s Back key goes back a screen, then leaves the setup', () => {
	walkthrough.start();
	walkthrough.next();
	expect(window.agBack?.()).toBe(true);
	expect(walkthrough.index).toBe(0);
	expect(window.agBack?.()).toBe(true);
	expect(walkthrough.isOpen).toBe(false);
});

test('it can open once the app list is there, or once the hub has no answer', () => {
	hub.hasList = false;
	expect(walkthrough.canOpen).toBe(false);
	hub.error = 'Open this inside the aGoldenHub app.';
	expect(walkthrough.canOpen).toBe(true);
});
