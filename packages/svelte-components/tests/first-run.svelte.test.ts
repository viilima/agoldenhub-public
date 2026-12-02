import { flushSync } from 'svelte';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { firstRun } from '../src/first-run.svelte.js';
import { Walkthrough } from '../src/walkthrough.svelte.js';
import { STEPS, answer } from './setup-steps.svelte.js';

const KEY = 'test-setup-done';
const veiled = (): boolean => document.documentElement.classList.contains('agsu-wait');

class Host {
	/** an error instead of an answer: no app to answer (a plain browser) */
	error = $state<string | null>(null);
}
const host = new Host();
const walkthrough = new Walkthrough({
	doneKey: KEY,
	steps: STEPS,
	noAnswer: () => host.error !== null
});
let stop: (() => void) | undefined;

/** runs firstRun the way SetupCard does: while a component is being set up */
function run(): void {
	stop = $effect.root(() => {
		firstRun(walkthrough);
	});
	flushSync();
}

beforeEach(() => {
	vi.useFakeTimers();
	localStorage.clear();
	answer.came = false;
	host.error = null;
	document.documentElement.classList.add('agsu-wait');
});
afterEach(() => {
	stop?.();
	walkthrough.close();
	vi.useRealTimers();
});

test('already done: the page shows at once and the setup stays shut', () => {
	localStorage.setItem(KEY, '1');
	run();
	expect(veiled()).toBe(false);
	expect(walkthrough.isOpen).toBe(false);
});

test('waits for the app rows, then opens with every group', () => {
	run();
	expect(walkthrough.isOpen).toBe(false);
	expect(veiled()).toBe(true);
	answer.came = true;
	flushSync();
	expect(walkthrough.isOpen).toBe(true);
	expect(walkthrough.steps.map((step) => step.title)).toContain('General');
});

test('no app to answer (an error): opens without the app rows', () => {
	run();
	host.error = 'Open this inside the app.';
	flushSync();
	expect(walkthrough.isOpen).toBe(true);
	expect(walkthrough.steps.map((step) => step.title)).not.toContain('General');
});

test('opens only once, even when the answer comes again', () => {
	run();
	answer.came = true;
	flushSync();
	walkthrough.close();
	localStorage.clear();
	answer.came = false;
	flushSync();
	answer.came = true;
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
