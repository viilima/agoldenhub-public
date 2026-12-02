// The native feature's calls, through both transports and in a plain browser.
import { afterEach, describe, expect, test, vi } from 'vitest';
import { onCallDone } from '#lib/bridge.js';
import {
	askInfo,
	askNotifications,
	hostSwitch,
	raise,
	sendAlarms,
	sendAlarmSound,
	sendFlash,
	sendTimerState,
	takeDismiss
} from '#lib/components/native/bridge.js';

type DesktopCall = (name: string, args: Record<string, unknown>) => Promise<unknown>;

/** a desktop host answering `answer` to every call */
function desktop(answer: unknown): ReturnType<typeof vi.fn<DesktopCall>> {
	const call = vi.fn<DesktopCall>(() => Promise.resolve(answer));
	window.HUBW = { call };
	return call;
}

afterEach(() => {
	delete window.HUBW;
	delete window.HUBA;
});

test('a plain browser: info fails, saying where to open it', async () => {
	await expect(askInfo()).rejects.toThrow('Open this inside the aGoldenTimer app.');
});

describe('the desktop app (window.HUBW)', () => {
	test('info: the platform, version and can, narrowed', async () => {
		const call = desktop({ platform: 'win32', version: '1.4.0', can: ['raise', 7] });
		expect(await askInfo()).toEqual({ platform: 'win32', version: '1.4.0', can: ['raise'] });
		expect(call).toHaveBeenCalledWith('info', {});
	});

	test('raise sends on', async () => {
		const call = desktop({});
		await raise(true);
		await raise(false);
		expect(call.mock.calls).toEqual([
			['raise', { on: true }],
			['raise', { on: false }]
		]);
	});

	test('a call the host lacks rejects', async () => {
		window.HUBW = { call: () => Promise.resolve({ error: 'Not found' }) };
		await expect(raise(true)).rejects.toThrow('Not found');
	});
});

describe('the Android app (window.HUBA)', () => {
	/** an Android host answering `answer`; returns the calls it got, as sent */
	function android(answer: unknown): { name: string; args: unknown }[] {
		const calls: { name: string; args: unknown }[] = [];
		window.HUBA = {
			call: (name, args, id) => {
				calls.push({ name, args: JSON.parse(args) });
				queueMicrotask(() => {
					onCallDone(id, true, JSON.stringify(answer));
				});
			}
		};
		return calls;
	}

	test('a host switch only reads without on, sets with it, and answers on', async () => {
		const calls = android({ on: true });
		expect(await hostSwitch('bubble')).toBe(true);
		expect(await hostSwitch('watchdog', false)).toBe(true);
		expect(calls).toEqual([
			{ name: 'bubble', args: {} },
			{ name: 'watchdog', args: { on: false } }
		]);
	});

	test('a host switch answering no on is off', async () => {
		android({});
		expect(await hostSwitch('vibrateOnly', true)).toBe(false);
	});

	test('notifications: allowed, open asks to show the setting, a missing answer counts as allowed', async () => {
		const calls = android({ allowed: false });
		expect(await askNotifications()).toBe(false);
		expect(await askNotifications(true)).toBe(false);
		expect(calls).toEqual([
			{ name: 'notifications', args: {} },
			{ name: 'notifications', args: { open: true } }
		]);
		android({});
		expect(await askNotifications()).toBe(true);
	});

	test('takeDismiss answers at, 0 when it says nothing', async () => {
		android({ at: 12345 });
		expect(await takeDismiss()).toBe(12345);
		android({ at: 'soon' });
		expect(await takeDismiss()).toBe(0);
	});

	test('the sync calls send their args as the contract says', async () => {
		const calls = android({});
		await sendAlarms([{ at: 5, label: 'Tea', secret: false }]);
		await sendTimerState({ state: 'running', end: 9, remain: 0, hidden: false, id: 'random' });
		await sendAlarmSound('');
		await sendFlash(true);
		expect(calls).toEqual([
			{ name: 'alarms', args: { list: [{ at: 5, label: 'Tea', secret: false }] } },
			{
				name: 'timerState',
				args: { state: 'running', end: 9, remain: 0, hidden: false, id: 'random' }
			},
			{ name: 'alarmSound', args: { data: '' } },
			{ name: 'flash', args: { on: true } }
		]);
	});
});
