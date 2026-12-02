import { flushSync } from 'svelte';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { firstRun } from '../../src/setup/firstRun.svelte.js';
import { Walkthrough } from '../../src/setup/walkthrough.svelte.js';
import { steps } from '../fakes.js';

const veiled = (): boolean => document.documentElement.classList.contains('agsu-wait');
const gate = $state({ open: false });
const walkthrough = new Walkthrough({ steps: () => steps(() => true) });
let stop: (() => void) | undefined;

function run(): void {
	stop = $effect.root(() => {
		firstRun(walkthrough, () => gate.open);
	});
	flushSync();
}

beforeEach(() => {
	vi.useFakeTimers();
	localStorage.clear();
	gate.open = false;
	document.documentElement.classList.add('agsu-wait');
});
afterEach(() => {
	stop?.();
	walkthrough.close();
	vi.useRealTimers();
});

test('already done: the page shows at once and the setup stays shut', () => {
	localStorage.setItem('ag-setup-done', '1');
	run();
	expect(veiled()).toBe(false);
	expect(walkthrough.isOpen).toBe(false);
});

test('opens once the app says it can, and only once', () => {
	run();
	expect(walkthrough.isOpen).toBe(false);
	gate.open = true;
	flushSync();
	expect(walkthrough.isOpen).toBe(true);
	walkthrough.close();
	localStorage.clear();
	gate.open = false;
	flushSync();
	gate.open = true;
	flushSync();
	expect(walkthrough.isOpen).toBe(false);
});

test('the page is never kept hidden longer than 4 s', () => {
	run();
	vi.advanceTimersByTime(4000);
	expect(veiled()).toBe(false);
});
