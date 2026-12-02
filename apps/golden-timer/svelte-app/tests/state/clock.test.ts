import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { TICK_MS } from '#lib/state/clock.svelte.js';

const load = async () => (await import('#lib/state/clock.svelte.js')).clock;
let hidden = false;

beforeEach(() => {
	vi.resetModules();
	vi.useFakeTimers();
	hidden = false;
	Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
});
afterEach(() => {
	vi.useRealTimers();
	Reflect.deleteProperty(document, 'hidden');
});

test('at rest it does not tick', async () => {
	const clock = await load();
	const before = clock.now;
	vi.advanceTimersByTime(TICK_MS * 5);
	expect(clock.now).toBe(before);
	expect(vi.getTimerCount()).toBe(0);
});

test('ticks while anyone counts down, with one interval for all', async () => {
	const clock = await load();
	clock.hold('random', true);
	clock.hold('tea', true);
	expect(vi.getTimerCount()).toBe(1);
	const start = clock.now;
	vi.advanceTimersByTime(TICK_MS * 3);
	expect(clock.now).toBe(start + TICK_MS * 3);
	clock.hold('random', false);
	vi.advanceTimersByTime(TICK_MS);
	expect(clock.now).toBe(start + TICK_MS * 4);
	clock.hold('tea', false);
	vi.advanceTimersByTime(TICK_MS * 5);
	expect(clock.now).toBe(start + TICK_MS * 4);
});

test('stops while the page is hidden and catches up when it shows', async () => {
	const clock = await load();
	const stop = clock.listen();
	clock.hold('random', true);
	hidden = true;
	document.dispatchEvent(new Event('visibilitychange'));
	const hiddenAt = clock.now;
	vi.advanceTimersByTime(60_000);
	expect(clock.now).toBe(hiddenAt);
	hidden = false;
	document.dispatchEvent(new Event('visibilitychange'));
	expect(clock.now).toBe(Date.now());
	stop();
	const stoppedAt = clock.now;
	vi.advanceTimersByTime(TICK_MS * 5);
	expect(clock.now).toBe(stoppedAt);
});

test('steps as often as its most eager holder asks', async () => {
	const clock = await load();
	clock.hold('history', true, 15_000);
	const start = clock.now;
	vi.advanceTimersByTime(TICK_MS * 3);
	expect(clock.now).toBe(start);
	clock.hold('random', true);
	expect(vi.getTimerCount()).toBe(1);
	vi.advanceTimersByTime(TICK_MS);
	expect(clock.now).toBe(start + TICK_MS * 4);
	clock.hold('random', false);
	vi.advanceTimersByTime(TICK_MS * 5);
	expect(clock.now).toBe(start + TICK_MS * 4);
	vi.advanceTimersByTime(15_000);
	expect(clock.now).toBe(start + TICK_MS * 4 + 15_000);
});
