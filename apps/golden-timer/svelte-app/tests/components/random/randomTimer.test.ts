import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { TICK_MS } from '#lib/state/clock.svelte.js';

/** a fresh timer and the time's up it rings through (ff.autoOffV2 set unless a test clears it) */
async function load() {
	const { randomTimer } = await import('#lib/components/random/randomTimer.svelte.js');
	const { timesUp } = await import('#lib/components/timesup/index.js');
	return { timer: randomTimer, timesUp };
}

const saved = (key: string): unknown => JSON.parse(localStorage.getItem(key) ?? 'null');
const NOW = new Date(2026, 0, 1, 10, 3, 20).getTime();

beforeEach(() => {
	localStorage.clear();
	localStorage.setItem('ff.autoOffV2', 'true');
	vi.resetModules();
	vi.useFakeTimers();
	vi.setSystemTime(NOW);
});
afterEach(() => {
	vi.useRealTimers();
});

test('at first: the default range, blank digits, a full fuse', async () => {
	const { timer } = await load();
	expect(timer.range).toEqual({ minM: 1, minS: 30, maxM: 4, maxS: 30, repeat: false });
	expect(timer.digits).toBe('--:--');
	expect(timer.fuse).toEqual({ percent: 100, mystery: false });
	expect(timer.statusText).toBe('Will go off somewhere between 01:30 and 04:30.');
	expect(timer.startLabel).toBe('Start');
});

test('start picks a length in the range and counts down from timestamps', async () => {
	const { timer } = await load();
	timer.start(Date.now(), () => 0.5);
	expect(timer.total).toBe(180_000);
	expect(timer.phase).toBe('running');
	expect(timer.digits).toBe('03:00');
	expect(timer.startLabel).toBe('Pause');
	expect(timer.statusText).toMatch(/^Fuse lit\. Est\. done .*10:06/);
	vi.advanceTimersByTime(45_000);
	expect(timer.digits).toBe('02:15');
	expect(timer.fuse.percent).toBeCloseTo(75);
	expect(saved('ff.rnd')).toEqual({
		state: 'running',
		endAt: NOW + 180_000,
		remain: 0,
		total: 180_000,
		log: timer.logId,
		owner: null,
		rounds: 1
	});
	expect(timer.logId).toMatch(/^[0-9a-z]+$/);
});

test('when the time is up it rings through time’s up and forgets ff.rnd', async () => {
	const { timer, timesUp } = await load();
	timer.start(Date.now(), () => 0);
	vi.advanceTimersByTime(90_000);
	expect(timer.phase).toBe('ringing');
	expect(timer.digits).toBe('00:00');
	expect(timer.fuse.percent).toBe(0);
	expect(timer.statusText).toBe('Time! That one was 01:30.');
	expect(timer.startLabel).toBe('Dismiss');
	expect(timesUp.titles).toEqual(['Random timer']);
	expect(saved('ff.rnd')).toBeNull();
	timer.toggle();
	expect(timer.phase).toBe('idle');
	expect(timesUp.ringing).toBe(false);
});

test('dismissing time’s up (the overlay) puts the timer back to idle', async () => {
	const { timer, timesUp } = await load();
	timer.start(Date.now(), () => 0);
	vi.advanceTimersByTime(90_000);
	timesUp.dismiss();
	expect(timer.phase).toBe('idle');
	expect(timer.statusText).toBe('Will go off somewhere between 01:30 and 04:30.');
});

test('pause keeps what is left, resume goes on from there, stop goes back to idle', async () => {
	const { timer } = await load();
	timer.start(Date.now(), () => 0);
	vi.advanceTimersByTime(30_000);
	timer.toggle();
	expect(timer.phase).toBe('paused');
	expect(timer.statusText).toBe('Paused.');
	expect(timer.startLabel).toBe('Resume');
	expect(saved('ff.rnd')).toMatchObject({ state: 'paused', remain: 60_000 });
	vi.advanceTimersByTime(600_000);
	expect(timer.digits).toBe('01:00');
	timer.toggle();
	expect(timer.phase).toBe('running');
	expect(timer.statusText).toMatch(/^Resumed\. Est\. done /);
	vi.advanceTimersByTime(59_000);
	expect(timer.phase).toBe('running');
	timer.stop();
	expect(timer.phase).toBe('idle');
	expect(saved('ff.rnd')).toBeNull();
	vi.advanceTimersByTime(10_000);
	expect(timer.phase).toBe('idle');
});

test('keep the time secret: ??:??, a crawling fuse, no estimated end', async () => {
	localStorage.setItem('ff.hide', 'true');
	const { timer } = await load();
	expect(timer.digits).toBe('??:??');
	timer.start(Date.now(), () => 0);
	expect(timer.digits).toBe('??:??');
	expect(timer.fuse).toEqual({ percent: 100, mystery: true });
	expect(timer.statusText).toBe("Fuse lit. It'll go off when it goes off.");
	vi.advanceTimersByTime(90_000);
	expect(timer.digits).toBe('00:00');
	expect(timer.statusText).toBe('Time! That one was 01:30.');
});

test('auto-repeat starts the next round three seconds after it rings', async () => {
	const { timer, timesUp } = await load();
	timer.setRepeat(true);
	timer.start(Date.now(), () => 0);
	vi.advanceTimersByTime(90_000);
	expect(timesUp.ringing).toBe(true);
	vi.advanceTimersByTime(3000);
	expect(timer.phase).toBe('running');
	expect(timesUp.ringing).toBe(false);
	expect(saved('ff.rnd')).toMatchObject({ rounds: 2 });
});

test('auto-repeat does not start again once dismissed', async () => {
	const { timer, timesUp } = await load();
	timer.setRepeat(true);
	timer.start(Date.now(), () => 0);
	vi.advanceTimersByTime(90_000);
	timesUp.dismiss();
	vi.advanceTimersByTime(5000);
	expect(timer.phase).toBe('idle');
});

test('+1 min adds to what is left and to the length', async () => {
	const { timer } = await load();
	timer.start(Date.now(), () => 0);
	timer.addMinute();
	expect(timer.total).toBe(150_000);
	expect(timer.digits).toBe('02:30');
	expect(timer.statusText).toMatch(/^Added a minute\./);
	vi.advanceTimersByTime(90_000);
	expect(timer.phase).toBe('running');
	vi.advanceTimersByTime(60_000);
	expect(timer.phase).toBe('ringing');
});

test('a running timer saved before a reload goes on and rings at its time', async () => {
	localStorage.setItem(
		'ff.rnd',
		JSON.stringify({
			state: 'running',
			endAt: NOW + 20_000,
			remain: 0,
			total: 60_000,
			log: 'abc',
			owner: null,
			rounds: 4
		})
	);
	const { timer } = await load();
	timer.restore();
	expect(timer.phase).toBe('running');
	expect(timer.digits).toBe('00:20');
	expect(timer.fuse.percent).toBeCloseTo(33.33, 1);
	expect(timer.statusText).toMatch(/^Still running\. Est\. done /);
	expect(saved('ff.rnd')).toMatchObject({ log: 'abc', rounds: 4 });
	vi.advanceTimersByTime(20_000);
	expect(timer.phase).toBe('ringing');
});

test('a paused timer saved before a reload stays paused', async () => {
	localStorage.setItem(
		'ff.rnd',
		JSON.stringify({ state: 'paused', endAt: 1, remain: 42_000, total: 60_000 })
	);
	const { timer } = await load();
	timer.restore();
	expect(timer.phase).toBe('paused');
	expect(timer.digits).toBe('00:42');
});

test('a timer that ended while the app was closed, or broken data, is forgotten', async () => {
	localStorage.setItem(
		'ff.rnd',
		JSON.stringify({ state: 'running', endAt: NOW - 1, remain: 0, total: 60_000 })
	);
	const first = await load();
	first.timer.restore();
	expect(first.timer.phase).toBe('idle');
	expect(localStorage.getItem('ff.rnd')).toBe('null');
	vi.resetModules();
	localStorage.setItem('ff.rnd', '{broken');
	const second = await load();
	second.timer.restore();
	expect(second.timer.phase).toBe('idle');
	expect(localStorage.getItem('ff.rnd')).toBe('null');
});

test('the one-time switch-off: without ff.autoOffV2, ff.auto is turned off once', async () => {
	localStorage.removeItem('ff.autoOffV2');
	localStorage.setItem('ff.auto', 'true');
	const first = await load();
	first.timer.restore();
	expect(first.timer.auto).toBe(false);
	expect(saved('ff.auto')).toBe(false);
	expect(saved('ff.autoOffV2')).toBe(true);
	vi.resetModules();
	localStorage.setItem('ff.auto', 'true');
	const second = await load();
	second.timer.restore();
	expect(second.timer.auto).toBe(true);
});

test('answerCall: ready without auto, started with it, busy while one goes; the panel is called each time', async () => {
	const { timer } = await load();
	expect(timer.answerCall()).toBe('ready');
	expect(timer.phase).toBe('idle');
	timer.setAuto(true);
	expect(saved('ff.auto')).toBe(true);
	expect(timer.answerCall()).toBe('started');
	expect(timer.phase).toBe('running');
	expect(timer.answerCall()).toBe('busy');
	timer.pause();
	expect(timer.answerCall()).toBe('busy');
	expect(timer.calls).toBe(4);
});

test('the range is tidied and saved in the earlier app’s shape', async () => {
	const { timer } = await load();
	timer.setPart('minS', 75);
	expect(timer.range).toMatchObject({ minM: 2, minS: 15 });
	expect(saved('ff.timer3')).toEqual({
		hide: false,
		repeat: false,
		minM: '2',
		minS: '15',
		maxM: '4',
		maxS: '30'
	});
	timer.setPart('maxM', -4);
	expect(timer.range).toMatchObject({ maxM: 0, maxS: 30 });
	expect(timer.statusText).toBe('Will go off somewhere between 00:30 and 02:15.');
});

test('a quick range sets both ends', async () => {
	const { timer } = await load();
	timer.setQuick({ from: 30, to: 180 });
	expect(timer.range).toMatchObject({ minM: 0, minS: 30, maxM: 3, maxS: 0 });
	expect(saved('ff.timer3')).toMatchObject({ minS: '30', maxM: '3' });
});

test('setHide saves ff.hide, and its copy in ff.timer3', async () => {
	const { timer } = await load();
	timer.setHide(true);
	expect(saved('ff.hide')).toBe(true);
	expect(saved('ff.timer3')).toMatchObject({ hide: true });
});

test('the clock only ticks while it runs', async () => {
	const { timer } = await load();
	const { clock } = await import('#lib/state/index.js');
	const before = clock.now;
	vi.advanceTimersByTime(TICK_MS * 5);
	expect(clock.now).toBe(before);
	timer.start(Date.now(), () => 0);
	vi.advanceTimersByTime(TICK_MS * 5);
	expect(clock.now).toBe(Date.now());
	timer.pause();
	const paused = clock.now;
	vi.advanceTimersByTime(TICK_MS * 5);
	expect(clock.now).toBe(paused);
});

test('each run is one entry in the timer log: paused, +1 min, then finished when it rings', async () => {
	const { timer } = await load();
	const { timerLog } = await import('#lib/state/index.js');
	timer.start(NOW, () => 0);
	const id = timer.logId;
	expect(timerLog.get(id)).toMatchObject({
		src: 'random',
		label: 'Random timer',
		cat: 'random',
		dur: 90_000,
		status: 'running'
	});
	timer.pause(NOW + 10_000);
	expect(timerLog.get(id)?.status).toBe('paused');
	timer.addMinute(NOW + 20_000);
	timer.resume(NOW + 30_000);
	expect(timerLog.get(id)).toMatchObject({ status: 'running', dur: 150_000, pausedMs: 20_000 });
	await vi.advanceTimersByTimeAsync(140_000 + 30_000);
	expect(timer.phase).toBe('ringing');
	expect(timerLog.get(id)).toMatchObject({ status: 'completed', ran: 150_000 });
	expect(timer.logId).toBeNull();
	timer.stop();
	expect(timerLog.get(id)?.status).toBe('completed');
});

test('stopped before it rang: its entry is cancelled', async () => {
	const { timer } = await load();
	const { timerLog } = await import('#lib/state/index.js');
	timer.start(NOW, () => 0);
	const id = timer.logId;
	timer.stop(NOW + 5000);
	expect(timerLog.get(id)).toMatchObject({ status: 'cancelled', end: NOW + 5000, ran: 5000 });
});
