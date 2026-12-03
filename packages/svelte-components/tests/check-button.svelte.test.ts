import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { CHECK_FADE_MS, CHECK_RESULT_MS, CheckButtonState } from '../src/check-button.svelte.js';

beforeEach(() => {
	vi.useFakeTimers();
});
afterEach(() => {
	vi.useRealTimers();
});

describe('CheckButtonState', () => {
	test('starts with the usual words, not busy', () => {
		const button = new CheckButtonState();
		expect([button.label, button.busy, button.faded]).toEqual(['Check for updates', false, false]);
		expect(button.resting).toBe(true);
	});

	test('not resting while it checks or shows a result', () => {
		const button = new CheckButtonState();
		button.start();
		const checking = button.resting;
		button.finish('done');
		expect([checking, button.resting]).toEqual([false, false]);
	});

	test('busy words while it checks', () => {
		const button = new CheckButtonState({ idle: 'Check', busy: 'Checking' });
		button.start();
		expect([button.label, button.busy]).toEqual(['Checking', true]);
	});

	test('the result stays, fades, then the usual words come back', () => {
		const button = new CheckButtonState({ idle: 'Check', busy: 'Checking' });
		button.start();
		button.finish('✓ Up to date');
		expect([button.label, button.busy, button.faded]).toEqual(['✓ Up to date', false, false]);
		vi.advanceTimersByTime(CHECK_RESULT_MS);
		expect(button.faded).toBe(true);
		vi.advanceTimersByTime(CHECK_FADE_MS);
		expect([button.label, button.faded]).toEqual(['Check', false]);
	});

	test('a new check while a result shows cancels its fading', () => {
		const button = new CheckButtonState({ idle: 'Check', busy: 'Checking' });
		button.finish('done');
		vi.advanceTimersByTime(CHECK_RESULT_MS - 1);
		button.start();
		vi.advanceTimersByTime(CHECK_RESULT_MS + CHECK_FADE_MS);
		expect([button.label, button.faded]).toEqual(['Checking', false]);
	});

	test('reset: the usual words at once, no fading left', () => {
		const button = new CheckButtonState({ idle: 'Check', busy: 'Checking' });
		button.finish('done');
		button.reset();
		expect([button.label, button.busy, button.faded]).toEqual(['Check', false, false]);
		vi.advanceTimersByTime(CHECK_RESULT_MS + CHECK_FADE_MS);
		expect(button.label).toBe('Check');
	});
});
