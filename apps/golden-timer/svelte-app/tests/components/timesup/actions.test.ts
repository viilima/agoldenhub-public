import { afterEach, beforeEach, expect, test, vi } from 'vitest';

let hidden = false;

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
	vi.useFakeTimers();
	vi.stubGlobal('indexedDB', undefined);
	hidden = false;
	Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	Reflect.deleteProperty(document, 'hidden');
});

test('startTimesUp reads the sound list and makes the clock follow the page being hidden', async () => {
	const { startTimesUp } = await import('#lib/components/timesup/actions.js');
	const { alarmSounds } = await import('#lib/components/timesup/index.js');
	const { clock } = await import('#lib/state/index.js');
	const stop = startTimesUp();
	await vi.waitFor(() => {
		expect(alarmSounds.ready).toBe(true);
	});
	clock.hold('test', true);
	hidden = true;
	document.dispatchEvent(new Event('visibilitychange'));
	const hiddenAt = clock.now;
	vi.advanceTimersByTime(5000);
	expect(clock.now).toBe(hiddenAt);
	stop();
	hidden = false;
	document.dispatchEvent(new Event('visibilitychange'));
	vi.advanceTimersByTime(5000);
	expect(clock.now).toBe(hiddenAt);
});
