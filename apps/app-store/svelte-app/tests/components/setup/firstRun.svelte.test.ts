import { flushSync } from 'svelte';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { firstRun } from '#lib/components/setup/firstRun.svelte.js';
import { walkthrough } from '#lib/components/setup/walkthrough.svelte.js';
import { hub } from '#lib/state/index.js';

const veiled = (): boolean => document.documentElement.classList.contains('agsu-wait');
let stop: (() => void) | undefined;

/** runs firstRun the way SetupCard does: while a component is being set up */
function run(): void {
	stop = $effect.root(() => {
		firstRun();
	});
	flushSync();
}

beforeEach(() => {
	vi.useFakeTimers();
	vi.stubGlobal('scrollTo', vi.fn());
	localStorage.clear();
	hub.hasList = false;
	hub.error = null;
	document.documentElement.classList.add('agsu-wait');
});
afterEach(() => {
	stop?.();
	walkthrough.close();
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

test('already done: the page shows at once and the setup stays shut', () => {
	localStorage.setItem('ag-setup-done', '1');
	run();
	expect(veiled()).toBe(false);
	expect(walkthrough.isOpen).toBe(false);
});

test('waits for the app list, then opens with every group', () => {
	run();
	expect(walkthrough.isOpen).toBe(false);
	expect(veiled()).toBe(true);
	hub.hasList = true;
	flushSync();
	expect(walkthrough.isOpen).toBe(true);
	expect(walkthrough.steps.map((step) => step.title)).toContain('General');
});

test('no app to answer (an error): opens without the app rows', () => {
	run();
	hub.error = 'Open this inside the aGoldenHub app.';
	flushSync();
	expect(walkthrough.isOpen).toBe(true);
	expect(walkthrough.steps.map((step) => step.title)).not.toContain('General');
});

test('opens only once, even when the list comes again', () => {
	run();
	hub.hasList = true;
	flushSync();
	walkthrough.close();
	localStorage.clear();
	hub.hasList = false;
	flushSync();
	hub.hasList = true;
	flushSync();
	expect(walkthrough.isOpen).toBe(false);
});

test('the page is never kept hidden longer than 4 s', () => {
	run();
	vi.advanceTimersByTime(3999);
	expect(veiled()).toBe(true);
	vi.advanceTimersByTime(1);
	expect(veiled()).toBe(false);
	expect(walkthrough.isOpen).toBe(false);
});

test('stopping (the component going away) cancels the 4 s timer', () => {
	run();
	stop?.();
	stop = undefined;
	vi.advanceTimersByTime(5000);
	expect(veiled()).toBe(true);
});
