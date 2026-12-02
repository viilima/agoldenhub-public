// The native feature's host calls (docs/host-bridge.md), each answer narrowed. Every one rejects in a plain browser,
// and when the host lacks the call: the caller decides what that means.
import { asBoolean, asNumber } from '@agoldenhub/types';
import { call, callRecord } from '#lib/bridge.js';
import { type HostInfo, type NativeAlarm, parseInfo, type TimerStateArgs } from './model.js';
import type { HostSwitch } from './presets.js';

/** what the host is and what it offers */
export async function askInfo(): Promise<HostInfo> {
	return parseInfo(await call('info'));
}

/** a host switch: sets it when `on` is given, else only reads it; answers its value now */
export async function hostSwitch(name: HostSwitch, on?: boolean): Promise<boolean> {
	const answer = await callRecord(name, on === undefined ? {} : { on });
	return asBoolean(answer['on']);
}

/** whether alarms can ring while the app is closed; `open` shows the system setting first */
export async function askNotifications(open = false): Promise<boolean> {
	const answer = await callRecord('notifications', open ? { open: true } : {});
	return asBoolean(answer['allowed'], true);
}

/** an alarm dismissed from its notification while the app was closed: up to when (0: none), once */
export async function takeDismiss(): Promise<number> {
	return asNumber((await callRecord('takeDismiss'))['at']);
}

/** everything that will ring */
export async function sendAlarms(list: readonly NativeAlarm[]): Promise<void> {
	await call('alarms', { list });
}

/** the timer the bubble, the widget and the notification show */
export async function sendTimerState(state: TimerStateArgs): Promise<void> {
	await call('timerState', { ...state });
}

/** the sound that rings next, as a data: URL ('' for the beeps) */
export async function sendAlarmSound(data: string): Promise<void> {
	await call('alarmSound', { data });
}

/** Settings → Flash */
export async function sendFlash(on: boolean): Promise<void> {
	await call('flash', { on });
}

/** desktop: the window shows, maximized and on top (true), or goes back as it was (false) */
export async function raise(on: boolean): Promise<void> {
	await call('raise', { on });
}
