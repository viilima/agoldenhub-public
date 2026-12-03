import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { onShown, whileVisible } from '../src/visible.js';

let hidden = false;
const show = (on: boolean): void => {
	hidden = !on;
	document.dispatchEvent(new Event('visibilitychange'));
};

beforeEach(() => {
	vi.useFakeTimers();
	hidden = false;
	Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
});
afterEach(() => {
	vi.useRealTimers();
	Reflect.deleteProperty(document, 'hidden');
});

test('runs every ms while the page shows, not right away', () => {
	const fn = vi.fn();
	const stop = whileVisible(100, fn);
	expect(fn).not.toHaveBeenCalled();
	vi.advanceTimersByTime(350);
	expect(fn).toHaveBeenCalledTimes(3);
	stop();
});

test('rests while hidden: no interval left running, and back when it shows', () => {
	const fn = vi.fn();
	const stop = whileVisible(100, fn);
	show(false);
	expect(vi.getTimerCount()).toBe(0);
	vi.advanceTimersByTime(1000);
	expect(fn).not.toHaveBeenCalled();
	show(true);
	expect(fn).not.toHaveBeenCalled();
	vi.advanceTimersByTime(100);
	expect(fn).toHaveBeenCalledTimes(1);
	stop();
});

test('onShow: runs once right away when the page shows again, never twice for one showing', () => {
	const fn = vi.fn();
	const stop = whileVisible(100, fn, { onShow: true });
	expect(fn).not.toHaveBeenCalled();
	show(false);
	show(true);
	show(true);
	expect(fn).toHaveBeenCalledTimes(1);
	stop();
});

test('started hidden, it waits for the page to show', () => {
	hidden = true;
	const fn = vi.fn();
	const stop = whileVisible(100, fn);
	expect(vi.getTimerCount()).toBe(0);
	show(true);
	vi.advanceTimersByTime(100);
	expect(fn).toHaveBeenCalledTimes(1);
	stop();
});

test('a tick that comes while hidden before the event is skipped', () => {
	const fn = vi.fn();
	const stop = whileVisible(100, fn);
	hidden = true;
	vi.advanceTimersByTime(300);
	expect(fn).not.toHaveBeenCalled();
	stop();
});

test('stopped, it neither ticks nor follows the page', () => {
	const fn = vi.fn();
	whileVisible(100, fn, { onShow: true })();
	show(false);
	show(true);
	vi.advanceTimersByTime(500);
	expect(fn).not.toHaveBeenCalled();
	expect(vi.getTimerCount()).toBe(0);
});

test('onShown runs each time the page shows, not when it hides, until stopped', () => {
	const fn = vi.fn();
	const stop = onShown(fn);
	show(false);
	expect(fn).not.toHaveBeenCalled();
	show(true);
	expect(fn).toHaveBeenCalledTimes(1);
	stop();
	show(false);
	show(true);
	expect(fn).toHaveBeenCalledTimes(1);
});
