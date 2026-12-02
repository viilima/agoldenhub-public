// Keeping the host up to date: each call only when its value changed, and only to a host that offers it.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { HostInfo } from '#lib/components/native/index.js';

const fake = vi.hoisted(() => ({
	nativeList: vi.fn<(now: number) => { at: number; label: string; alarm: true }[]>(() => []),
	dismissDue: vi.fn<(upTo: number) => number>(() => 0)
}));
vi.mock('#lib/components/alarms/index.js', () => ({ alarms: fake }));

type DesktopCall = (name: string, args: Record<string, unknown>) => Promise<unknown>;

const NOW = new Date(2026, 0, 1, 10, 0, 0).getTime();
const ANDROID: HostInfo = {
	platform: 'android',
	version: '1.4.0',
	can: ['nativeAlarms', 'keepAwake']
};
const DESKTOP: HostInfo = { platform: 'win32', version: '1.4.0', can: ['raise'] };

let call: ReturnType<typeof vi.fn<DesktopCall>>;
let stop: () => void = () => undefined;
/** runs the pending effects (the Svelte the fresh modules loaded) */
let flushSync: () => void = () => undefined;

/** fresh state modules, the sync started on a host that answered `info` */
async function start(info: HostInfo | null) {
	({ flushSync } = await import('svelte'));
	const { host } = await import('#lib/components/native/host.svelte.js');
	const { startSync } = await import('#lib/components/native/sync.svelte.js');
	const { randomTimer } = await import('#lib/components/random/index.js');
	const { timers } = await import('#lib/components/timers/index.js');
	const { timesUp } = await import('#lib/components/timesup/index.js');
	timers.restore();
	if (info) host.setInfo(info);
	stop = startSync();
	flushSync();
	return { host, randomTimer, timers, timesUp };
}

/** the args of every call named `name`, in order */
const sent = (name: string): unknown[] =>
	call.mock.calls.filter(([each]) => each === name).map(([, args]) => args);

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
	vi.useFakeTimers();
	vi.setSystemTime(NOW);
	fake.nativeList.mockReset().mockReturnValue([]);
	call = vi.fn<DesktopCall>(() => Promise.resolve({}));
	window.HUBW = { call };
});
afterEach(() => {
	stop();
	delete window.HUBW;
	vi.useRealTimers();
});

test('before info answers, and in a plain browser, nothing is sent', async () => {
	await start(null);
	expect(call).not.toHaveBeenCalled();
});

describe('Android', () => {
	test('once info answers, the alarms, the timer state, the sound and Flash go out once each', async () => {
		const { host } = await start(null);
		host.setInfo(ANDROID);
		flushSync();
		expect(sent('alarms')).toEqual([{ list: [] }]);
		expect(sent('timerState')).toEqual([
			{ state: 'idle', end: 0, remain: 0, hidden: false, id: '' }
		]);
		expect(sent('alarmSound')).toEqual([{ data: '' }]);
		expect(sent('flash')).toEqual([{ on: false }]);
		expect(sent('raise')).toEqual([]);
	});

	test('a random timer starting: alarms and timerState again, the clock ticking: nothing more', async () => {
		const { randomTimer } = await start(ANDROID);
		call.mockClear();
		randomTimer.start(NOW, () => 0);
		flushSync();
		const end = randomTimer.endAt;
		expect(sent('alarms')).toEqual([{ list: [{ at: end, label: 'Random timer', secret: false }] }]);
		expect(sent('timerState')).toEqual([
			{ state: 'running', end, remain: 0, hidden: false, id: 'random' }
		]);
		call.mockClear();
		vi.advanceTimersByTime(3000);
		flushSync();
		expect(call).not.toHaveBeenCalled();
	});

	test('each running custom timer and the alarms list go out together', async () => {
		const alarm = { at: NOW + 3_600_000, label: '11:00', alarm: true } as const;
		fake.nativeList.mockReturnValue([alarm]);
		const { timers } = await start(ANDROID);
		expect(fake.nativeList).toHaveBeenCalledWith(NOW);
		timers.start({ label: 'Tea', cat: 'custom', dur: 60_000 });
		flushSync();
		expect(sent('alarms').at(-1)).toEqual({
			list: [{ at: NOW + 60_000, label: 'Tea', secret: false }, alarm]
		});
	});

	test('pausing a timer sends timerState, not alarms twice for the same list', async () => {
		const { timers } = await start(ANDROID);
		const id = timers.start({ label: 'Tea', cat: 'custom', dur: 60_000 }) ?? '';
		flushSync();
		call.mockClear();
		timers.pause(id, NOW + 1000);
		flushSync();
		expect(sent('timerState')).toEqual([
			{ state: 'paused', end: 0, remain: 59_000, hidden: false, id }
		]);
		expect(sent('alarms')).toEqual([{ list: [] }]);
	});

	test('Flash changing is sent; setting it to what was sent is not', async () => {
		const { timesUp } = await start(ANDROID);
		timesUp.setFlash(true);
		flushSync();
		timesUp.setFlash(true);
		flushSync();
		expect(sent('flash')).toEqual([{ on: false }, { on: true }]);
	});

	test('a send that failed is sent again at the next change', async () => {
		call.mockImplementation((name) =>
			name === 'flash' ? Promise.reject(new Error('busy')) : Promise.resolve({})
		);
		const { timesUp } = await start(ANDROID);
		await vi.advanceTimersByTimeAsync(0);
		call.mockImplementation(() => Promise.resolve({}));
		timesUp.setFlash(true);
		flushSync();
		timesUp.setFlash(false);
		flushSync();
		expect(sent('flash')).toEqual([{ on: false }, { on: true }, { on: false }]);
	});

	test('the next alarm sound is sent when it changes', async () => {
		const { memory } = await import('../settings/memory.js');
		const { alarmSounds } = await import('#lib/components/timesup/index.js');
		await start(ANDROID);
		await alarmSounds.load(
			memory([
				{ id: 's1', name: 'one.mp3', data: 'data:audio/mpeg;base64,AA' },
				{ id: 's2', name: 'two.mp3', data: 'data:audio/mpeg;base64,BB' }
			])
		);
		flushSync();
		alarmSounds.setNext('s2');
		flushSync();
		alarmSounds.remove('s1');
		alarmSounds.remove('s2');
		flushSync();
		expect(sent('alarmSound')).toEqual([
			{ data: '' },
			{ data: 'data:audio/mpeg;base64,AA' },
			{ data: 'data:audio/mpeg;base64,BB' },
			{ data: '' }
		]);
	});

	test('a host without nativeAlarms gets no alarms and no sound, but still timerState', async () => {
		await start({ platform: 'android', version: '', can: [] });
		expect(sent('alarms')).toEqual([]);
		expect(sent('alarmSound')).toEqual([]);
		expect(sent('timerState')).toHaveLength(1);
	});
});

describe('desktop raise', () => {
	test('nothing but raise goes to the desktop', async () => {
		const { timesUp } = await start(DESKTOP);
		timesUp.setFlash(true);
		flushSync();
		expect(call).not.toHaveBeenCalled();
	});

	test('ringing with Pop up on top: raise(true); the ringing stopping: raise(false)', async () => {
		const { host, timesUp } = await start(DESKTOP);
		host.setFront(true);
		const id = timesUp.ring({ title: 'Tea' });
		flushSync();
		expect(sent('raise')).toEqual([{ on: true }]);
		timesUp.ring({ title: 'Egg' });
		flushSync();
		expect(sent('raise')).toEqual([{ on: true }]);
		timesUp.release(id);
		timesUp.dismiss();
		flushSync();
		expect(sent('raise')).toEqual([{ on: true }, { on: false }]);
	});

	test('Flash raises it too', async () => {
		const { timesUp } = await start(DESKTOP);
		timesUp.setFlash(true);
		timesUp.ring({ title: 'Tea' });
		flushSync();
		expect(sent('raise')).toEqual([{ on: true }]);
		timesUp.dismiss();
	});

	test('with neither on, ringing does not raise it', async () => {
		const { timesUp } = await start(DESKTOP);
		timesUp.ring({ title: 'Tea' });
		flushSync();
		timesUp.dismiss();
		flushSync();
		expect(sent('raise')).toEqual([]);
	});

	test('a host without raise is never asked', async () => {
		const { host, timesUp } = await start({ platform: 'linux', version: '', can: [] });
		host.setFront(true);
		timesUp.ring({ title: 'Tea' });
		flushSync();
		timesUp.dismiss();
		expect(sent('raise')).toEqual([]);
	});
});
