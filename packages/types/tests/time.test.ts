import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { sleep, Timer } from '../src/time.js';

beforeEach(() => {
	vi.useFakeTimers();
});
afterEach(() => {
	vi.useRealTimers();
});

describe('sleep', () => {
	test('resolves only once the time has passed', async () => {
		let done = false;
		const waiting = sleep(1000).then(() => {
			done = true;
		});
		await vi.advanceTimersByTimeAsync(999);
		expect(done).toBe(false);
		await vi.advanceTimersByTimeAsync(1);
		await waiting;
		expect(done).toBe(true);
	});

	test('sleep(0) still waits for the timer', async () => {
		const spy = vi.fn();
		void sleep(0).then(spy);
		await Promise.resolve();
		expect(spy).not.toHaveBeenCalled();
		await vi.runAllTimersAsync();
		expect(spy).toHaveBeenCalledOnce();
	});

	test('resolves with undefined', async () => {
		const waiting = sleep(10);
		await vi.advanceTimersByTimeAsync(10);
		await expect(waiting).resolves.toBeUndefined();
	});

	test('a negative wait resolves on the next timer turn, like 0', async () => {
		const spy = vi.fn();
		void sleep(-50).then(spy);
		await vi.advanceTimersByTimeAsync(0);
		expect(spy).toHaveBeenCalledOnce();
	});
});

describe('Timer', () => {
	test('runs the callback after the delay, once', () => {
		const timer = new Timer();
		const callback = vi.fn();
		timer.start(callback, 500);
		vi.advanceTimersByTime(499);
		expect(callback).not.toHaveBeenCalled();
		vi.advanceTimersByTime(1);
		expect(callback).toHaveBeenCalledOnce();
		vi.advanceTimersByTime(5000);
		expect(callback).toHaveBeenCalledOnce();
	});

	test('starting again replaces the pending one', () => {
		const timer = new Timer();
		const first = vi.fn();
		const second = vi.fn();
		timer.start(first, 500);
		vi.advanceTimersByTime(400);
		timer.start(second, 500);
		vi.advanceTimersByTime(400);
		expect(first).not.toHaveBeenCalled();
		expect(second).not.toHaveBeenCalled();
		vi.advanceTimersByTime(100);
		expect(first).not.toHaveBeenCalled();
		expect(second).toHaveBeenCalledOnce();
		expect(vi.getTimerCount()).toBe(0);
	});

	test('stop cancels the pending callback; stopping twice or before any start is harmless', () => {
		const timer = new Timer();
		expect(() => {
			timer.stop();
		}).not.toThrow();
		const callback = vi.fn();
		timer.start(callback, 100);
		timer.stop();
		timer.stop();
		vi.advanceTimersByTime(1000);
		expect(callback).not.toHaveBeenCalled();
	});

	test('two timers are independent', () => {
		const a = new Timer();
		const b = new Timer();
		const spyA = vi.fn();
		const spyB = vi.fn();
		a.start(spyA, 100);
		b.start(spyB, 100);
		a.stop();
		vi.advanceTimersByTime(100);
		expect(spyA).not.toHaveBeenCalled();
		expect(spyB).toHaveBeenCalledOnce();
	});

	test('a callback can start its own timer again (a repeating check)', () => {
		const timer = new Timer();
		let runs = 0;
		const tickOnce = (): void => {
			runs++;
			if (runs < 3) timer.start(tickOnce, 100);
		};
		timer.start(tickOnce, 100);
		vi.advanceTimersByTime(1000);
		expect(runs).toBe(3);
		expect(vi.getTimerCount()).toBe(0);
	});

	test('stop after the callback ran is harmless, and start works again', () => {
		const timer = new Timer();
		const callback = vi.fn();
		timer.start(callback, 10);
		vi.advanceTimersByTime(10);
		timer.stop();
		timer.start(callback, 10);
		vi.advanceTimersByTime(10);
		expect(callback).toHaveBeenCalledTimes(2);
	});

	test('restarting many times leaves exactly one pending timeout', () => {
		const timer = new Timer();
		const callback = vi.fn();
		for (let i = 0; i < 50; i++) timer.start(callback, 100);
		expect(vi.getTimerCount()).toBe(1);
		vi.advanceTimersByTime(100);
		expect(callback).toHaveBeenCalledOnce();
	});

	test('0 ms runs on the next timer turn, not at once', () => {
		const timer = new Timer();
		const callback = vi.fn();
		timer.start(callback, 0);
		expect(callback).not.toHaveBeenCalled();
		vi.advanceTimersByTime(0);
		expect(callback).toHaveBeenCalledOnce();
	});
});
