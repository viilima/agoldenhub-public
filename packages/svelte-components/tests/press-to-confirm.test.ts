import { flushSync } from 'svelte';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { PressToConfirm } from '../src/press-to-confirm.svelte.js';
import { watch } from './watch.svelte.js';

beforeEach(() => {
	vi.useFakeTimers();
});
afterEach(() => {
	vi.useRealTimers();
});

test('acts only on the Nth press, then starts over', () => {
	const presses = new PressToConfirm(3, 1000);
	expect(presses.left).toBe(3);
	expect(presses.isArmed).toBe(false);
	expect(presses.press()).toBe(false);
	expect(presses.isArmed).toBe(true);
	expect(presses.left).toBe(2);
	expect(presses.press()).toBe(false);
	expect(presses.press()).toBe(true);
	expect(presses.left).toBe(3);
	expect(presses.isArmed).toBe(false);
	expect(vi.getTimerCount()).toBe(0);
});

test('one press needed: every press acts', () => {
	const presses = new PressToConfirm(1, 1000);
	expect(presses.press()).toBe(true);
	expect(presses.press()).toBe(true);
	expect(presses.isArmed).toBe(false);
});

test('waiting longer than the window between presses disarms', () => {
	const presses = new PressToConfirm(3, 1000);
	presses.press();
	vi.advanceTimersByTime(999);
	expect(presses.isArmed).toBe(true);
	presses.press();
	vi.advanceTimersByTime(999);
	expect(presses.left).toBe(1);
	vi.advanceTimersByTime(1);
	expect(presses.left).toBe(3);
	expect(presses.press()).toBe(false);
});

test('disarm starts over at once and cancels the timer', () => {
	const presses = new PressToConfirm(2, 1000);
	presses.press();
	presses.disarm();
	expect(presses.isArmed).toBe(false);
	expect(vi.getTimerCount()).toBe(0);
});

test('disarm with nothing pressed is harmless', () => {
	const presses = new PressToConfirm(2, 1000);
	presses.disarm();
	expect(presses.left).toBe(2);
	expect(presses.isArmed).toBe(false);
});

test('each press restarts the window: steady presses never time out', () => {
	const presses = new PressToConfirm(4, 1000);
	presses.press();
	vi.advanceTimersByTime(900);
	presses.press();
	vi.advanceTimersByTime(900);
	presses.press();
	vi.advanceTimersByTime(900);
	expect(presses.left).toBe(1);
	expect(presses.press()).toBe(true);
	expect(vi.getTimerCount()).toBe(0);
});

test('two instances keep their own count and timer', () => {
	const a = new PressToConfirm(2, 1000);
	const b = new PressToConfirm(2, 1000);
	a.press();
	expect(b.isArmed).toBe(false);
	b.press();
	a.disarm();
	expect(b.left).toBe(1);
	vi.advanceTimersByTime(1000);
	expect(b.left).toBe(2);
});

test('left and isArmed are reactive: effects see each press and the timeout', () => {
	const presses = new PressToConfirm(3, 1000);
	const left = watch(() => presses.left);
	const armed = watch(() => presses.isArmed);
	flushSync();
	presses.press();
	flushSync();
	presses.press();
	flushSync();
	vi.advanceTimersByTime(1000);
	flushSync();
	expect(left.seen).toEqual([3, 2, 1, 3]);
	// isArmed is a plain getter over `left`, so its effect re-runs on every change of `left`, even when the
	// answer stays true: the second press shows up as a repeated true
	expect(armed.seen).toEqual([false, true, true, false]);
	left.stop();
	armed.stop();
});
