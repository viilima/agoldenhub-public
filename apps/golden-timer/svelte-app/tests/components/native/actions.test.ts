// Asking the host, its switches, and the three functions the host calls on window.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const fake = vi.hoisted(() => ({
	nativeList: vi.fn<(now: number) => { at: number; label: string; alarm: true }[]>(() => []),
	dismissDue: vi.fn<(upTo: number) => number>(() => 0)
}));
vi.mock('#lib/components/alarms/index.js', () => ({ alarms: fake }));

type DesktopCall = (name: string, args: Record<string, unknown>) => Promise<unknown>;

const NOW = new Date(2026, 0, 1, 10, 0, 0).getTime();

let call: ReturnType<typeof vi.fn<DesktopCall>>;
/** what the fake host answers, by call name */
let answers: Record<string, unknown>;

/** a host answering from `answers` (a missing name: Not found) */
function fakeHost(): void {
	call = vi.fn<DesktopCall>((name) =>
		name in answers ? Promise.resolve(answers[name]) : Promise.resolve({ error: 'Not found' })
	);
	window.HUBW = { call };
}

/** fresh modules: the actions, the host state, and the timers they end */
async function load() {
	const actions = await import('#lib/components/native/actions.js');
	const { host } = await import('#lib/components/native/host.svelte.js');
	const { randomTimer } = await import('#lib/components/random/index.js');
	const { timers } = await import('#lib/components/timers/index.js');
	const { timerLog } = await import('#lib/state/index.js');
	const { timesUp } = await import('#lib/components/timesup/index.js');
	timers.restore();
	return { ...actions, host, randomTimer, timers, timerLog, timesUp };
}

const sent = (name: string): unknown[] =>
	call.mock.calls.filter(([each]) => each === name).map(([, args]) => args);

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
	vi.useFakeTimers();
	vi.setSystemTime(NOW);
	fake.dismissDue.mockReset().mockReturnValue(0);
	answers = {};
	fakeHost();
});
afterEach(() => {
	delete window.HUBW;
	vi.useRealTimers();
});

describe('loadHost', () => {
	test('a plain browser: nothing offered, nothing else asked', async () => {
		delete window.HUBW;
		const { loadHost, host } = await load();
		await loadHost();
		expect(host.info.platform).toBe('');
		expect(host.offers('bubble')).toBe(false);
	});

	test('keeps info, then reads each switch the host offers and the notifications', async () => {
		answers = {
			info: { platform: 'android', version: '1.4.0', can: ['bubble', 'watchdog', 'notifications'] },
			bubble: { on: true },
			watchdog: { on: false },
			notifications: { allowed: false }
		};
		fakeHost();
		const { loadHost, host } = await load();
		await loadHost();
		expect(host.info).toEqual({
			platform: 'android',
			version: '1.4.0',
			can: ['bubble', 'watchdog', 'notifications']
		});
		expect(host.switches).toEqual({
			keepAwake: false,
			watchdog: false,
			bubble: true,
			vibrateOnly: false
		});
		expect(host.notificationsOff).toBe(true);
		expect(sent('bubble')).toEqual([{}]);
		expect(sent('keepAwake')).toEqual([]);
	});
});

describe('setHostSwitch', () => {
	test('sends the change and shows what the host answers (the bubble: off when not allowed)', async () => {
		answers = { bubble: { on: false } };
		fakeHost();
		const { setHostSwitch, host } = await load();
		const pending = setHostSwitch('bubble', true);
		expect(host.switches.bubble).toBe(true);
		await pending;
		expect(sent('bubble')).toEqual([{ on: true }]);
		expect(host.switches.bubble).toBe(false);
	});

	test('a failed call puts the switch back', async () => {
		const { setHostSwitch, host } = await load();
		await setHostSwitch('watchdog', true);
		expect(host.switches.watchdog).toBe(false);
	});
});

describe('notifications', () => {
	test('ffNotifCheck asks again and shows or hides the warning', async () => {
		answers = {
			info: { platform: 'android', version: '', can: ['notifications'] },
			notifications: { allowed: false }
		};
		fakeHost();
		const { loadHost, ffNotifCheck, host } = await load();
		await loadHost();
		expect(host.notificationsOff).toBe(true);
		answers['notifications'] = { allowed: true };
		ffNotifCheck();
		await vi.advanceTimersByTimeAsync(0);
		expect(host.notificationsOff).toBe(false);
		expect(sent('notifications')).toEqual([{}, {}]);
	});

	test('a host without notifications is never asked', async () => {
		const { ffNotifCheck } = await load();
		ffNotifCheck();
		await vi.advanceTimersByTimeAsync(0);
		expect(call).not.toHaveBeenCalled();
	});
});

describe('ffStopFromBubble', () => {
	test('the running random timer stops and its log entry is cancelled', async () => {
		const { ffStopFromBubble, randomTimer, timerLog } = await load();
		randomTimer.start(NOW, () => 0);
		const log = randomTimer.logId;
		ffStopFromBubble('random', NOW + 1000);
		expect(randomTimer.phase).toBe('idle');
		expect(timerLog.get(log)).toMatchObject({ status: 'cancelled', end: NOW + 1000 });
	});

	test('a random timer whose time is up while the page slept finished at its end', async () => {
		const { ffStopFromBubble, randomTimer, timerLog } = await load();
		randomTimer.start(NOW, () => 0);
		const { endAt, logId } = randomTimer;
		ffStopFromBubble('random', endAt + 5000);
		expect(randomTimer.phase).toBe('idle');
		expect(timerLog.get(logId)).toMatchObject({ status: 'completed', end: endAt });
	});

	test('a running custom timer is cancelled, a ringing one dismissed', async () => {
		const { ffStopFromBubble, timers, timerLog, timesUp } = await load();
		const tea = timers.start({ label: 'Tea', cat: 'custom', dur: 60_000 }) ?? '';
		ffStopFromBubble(tea, NOW + 1000);
		expect(timers.list).toEqual([]);
		expect(timerLog.get(tea)).toMatchObject({ status: 'cancelled' });
		const egg = timers.start({ label: 'Egg', cat: 'custom', dur: 1000 }) ?? '';
		vi.advanceTimersByTime(1000);
		expect(timesUp.ringing).toBe(true);
		ffStopFromBubble(egg);
		expect(timers.list).toEqual([]);
		expect(timesUp.ringing).toBe(false);
		expect(timerLog.get(egg)).toMatchObject({ status: 'completed' });
	});

	test('a custom timer whose time is up while the page slept finished at its end', async () => {
		const { ffStopFromBubble, timers, timerLog } = await load();
		const tea = timers.start({ label: 'Tea', cat: 'custom', dur: 60_000 }) ?? '';
		ffStopFromBubble(tea, NOW + 90_000);
		expect(timers.list).toEqual([]);
		expect(timerLog.get(tea)).toMatchObject({ status: 'completed', end: NOW + 60_000 });
	});

	test("an alarm's countdown past its time is left to the alarms, which log it and arm the next", async () => {
		localStorage.setItem(
			'ff.tactive',
			JSON.stringify([
				{
					id: 'al1',
					label: '07:00',
					cat: 'custom',
					dur: 60_000,
					endAt: NOW + 60_000,
					remain: 60_000,
					state: 'running',
					alarm: 'a1'
				}
			])
		);
		const { ffStopFromBubble } = await load();
		ffStopFromBubble('al1', NOW + 61_000);
		expect(fake.dismissDue).toHaveBeenCalledWith(NOW + 61_000);
	});

	test('an id nothing has is left alone', async () => {
		const { ffStopFromBubble, timers } = await load();
		timers.start({ label: 'Tea', cat: 'custom', dur: 60_000 });
		ffStopFromBubble('gone');
		ffStopFromBubble(42);
		expect(timers.list).toHaveLength(1);
	});
});

describe('ffDismissDone', () => {
	test('ends what was due by then and what rings, keeps the rest, and counts them with the alarms', async () => {
		fake.dismissDue.mockReturnValue(2);
		const { ffDismissDone, timers, timerLog, randomTimer } = await load();
		const tea = timers.start({ label: 'Tea', cat: 'custom', dur: 60_000 }) ?? '';
		const egg = timers.start({ label: 'Egg', cat: 'custom', dur: 600_000 }) ?? '';
		randomTimer.start(NOW, () => 0);
		const { endAt, logId } = randomTimer;
		expect(ffDismissDone(NOW + 120_000)).toBe(2 + 2);
		expect(fake.dismissDue).toHaveBeenCalledWith(NOW + 120_000);
		expect(timers.list.map((t) => t.id)).toEqual([egg]);
		expect(timerLog.get(tea)).toMatchObject({ status: 'completed', end: NOW + 60_000 });
		expect(randomTimer.phase).toBe('idle');
		expect(timerLog.get(logId)).toMatchObject({ status: 'completed', end: endAt });
	});

	test('without a time it ends what is due now', async () => {
		const { ffDismissDone, timers, timesUp } = await load();
		timers.start({ label: 'Tea', cat: 'custom', dur: 1000 });
		vi.advanceTimersByTime(1000);
		expect(ffDismissDone()).toBe(1);
		expect(timers.list).toEqual([]);
		expect(timesUp.ringing).toBe(false);
		expect(fake.dismissDue).toHaveBeenCalledWith(NOW + 1000);
	});
});

describe('takeDismissOnce', () => {
	test('an at > 0 ends what was due by then', async () => {
		answers = {
			info: { platform: 'android', version: '', can: [] },
			takeDismiss: { at: NOW + 120_000 }
		};
		fakeHost();
		const { loadHost, takeDismissOnce, timers } = await load();
		timers.start({ label: 'Tea', cat: 'custom', dur: 60_000 });
		await loadHost();
		await takeDismissOnce();
		expect(timers.list).toEqual([]);
		expect(fake.dismissDue).toHaveBeenCalledWith(NOW + 120_000);
	});

	test('0 ends nothing', async () => {
		answers = { info: { platform: 'android', version: '', can: [] }, takeDismiss: { at: 0 } };
		fakeHost();
		const { loadHost, takeDismissOnce, timers } = await load();
		timers.start({ label: 'Tea', cat: 'custom', dur: 60_000 });
		await loadHost();
		await takeDismissOnce();
		expect(timers.list).toHaveLength(1);
		expect(fake.dismissDue).not.toHaveBeenCalled();
	});

	test('the desktop is not asked', async () => {
		answers = { info: { platform: 'linux', version: '', can: [] } };
		fakeHost();
		const { loadHost, takeDismissOnce } = await load();
		await loadHost();
		await takeDismissOnce();
		expect(sent('takeDismiss')).toEqual([]);
	});
});

describe('startNative', () => {
	test('asks info, takes a dismiss once, syncs, and reads the switches again when the page shows', async () => {
		answers = {
			info: { platform: 'android', version: '', can: ['bubble'] },
			takeDismiss: { at: 0 },
			bubble: { on: false },
			timerState: {},
			flash: {}
		};
		fakeHost();
		const { startNative } = await import('#lib/components/native/start.js');
		const { host } = await import('#lib/components/native/host.svelte.js');
		const stop = startNative();
		await vi.advanceTimersByTimeAsync(0);
		expect(host.info.platform).toBe('android');
		expect(sent('takeDismiss')).toEqual([{}]);
		expect(sent('timerState')).toHaveLength(1);
		answers['bubble'] = { on: true };
		document.dispatchEvent(new Event('visibilitychange'));
		await vi.advanceTimersByTimeAsync(0);
		expect(host.switches.bubble).toBe(true);
		stop();
		document.dispatchEvent(new Event('visibilitychange'));
		await vi.advanceTimersByTimeAsync(0);
		expect(sent('bubble')).toHaveLength(2);
	});

	test('in a plain browser it starts and stops without a call', async () => {
		delete window.HUBW;
		const { startNative } = await import('#lib/components/native/start.js');
		const stop = startNative();
		await vi.advanceTimersByTimeAsync(0);
		stop();
		expect(call).not.toHaveBeenCalled();
	});
});
