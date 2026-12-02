import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const load = async () => (await import('#lib/components/timesup/awake.svelte.js')).keepAwake;
let hidden = false;

/** a Wake Lock API that hands out locks; returns them */
function fakeWakeLock() {
	const locks: { released: boolean }[] = [];
	const request = vi.fn(() => {
		const lock = {
			released: false,
			release: () => {
				lock.released = true;
				return Promise.resolve();
			},
			addEventListener: () => undefined
		};
		locks.push(lock);
		return Promise.resolve(lock);
	});
	Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
	return { locks, request };
}

/** lets the promises of the Wake Lock API settle */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
	hidden = false;
	Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
});
afterEach(() => {
	Reflect.deleteProperty(document, 'hidden');
	Reflect.deleteProperty(navigator, 'wakeLock');
});

test('off unless ff.awake is true', async () => {
	expect((await load()).enabled).toBe(false);
	vi.resetModules();
	localStorage.setItem('ff.awake', 'true');
	expect((await load()).enabled).toBe(true);
	vi.resetModules();
	localStorage.setItem('ff.awake', '"yes"');
	expect((await load()).enabled).toBe(false);
});

test('turned off: a running timer takes no lock', async () => {
	const { request } = fakeWakeLock();
	const awake = await load();
	awake.hold('random', true);
	expect(request).not.toHaveBeenCalled();
});

test('turned on: the lock is held while a timer runs and let go after', async () => {
	const { locks, request } = fakeWakeLock();
	const awake = await load();
	awake.setEnabled(true);
	expect(localStorage.getItem('ff.awake')).toBe('true');
	awake.hold('random', true);
	await settle();
	expect(locks).toHaveLength(1);
	expect(request).toHaveBeenCalledWith('screen');
	awake.hold('random', false);
	expect(locks[0]?.released).toBe(true);
});

test('asks again when the page shows after being hidden', async () => {
	const { locks } = fakeWakeLock();
	const awake = await load();
	const stop = awake.listen();
	awake.setEnabled(true);
	awake.hold('random', true);
	await settle();
	expect(locks).toHaveLength(1);
	hidden = true;
	document.dispatchEvent(new Event('visibilitychange'));
	expect(locks[0]?.released).toBe(true);
	hidden = false;
	document.dispatchEvent(new Event('visibilitychange'));
	await settle();
	expect(locks).toHaveLength(2);
	stop();
});

test('without the Wake Lock API nothing happens', async () => {
	const awake = await load();
	awake.setEnabled(true);
	expect(() => {
		awake.hold('random', true);
	}).not.toThrow();
});

test('a lock that arrives after the timer stopped is let go at once', async () => {
	const { locks } = fakeWakeLock();
	const awake = await load();
	awake.setEnabled(true);
	awake.hold('random', true);
	awake.hold('random', false);
	await settle();
	expect(locks[0]?.released).toBe(true);
});
