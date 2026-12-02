// What the native feature does: asks the host what it is and how its switches stand, changes a switch, and the three
// functions the host calls on window (host.ts puts them there). Calls go through bridge.ts, then the state is written.
import { asNumber, asString } from '@agoldenhub/types';
import { alarms } from '#lib/components/alarms/index.js';
import { randomTimer } from '#lib/components/random/index.js';
import { timers } from '#lib/components/timers/index.js';
import { timerLog } from '#lib/state/index.js';
import { askInfo, askNotifications, hostSwitch, takeDismiss } from './bridge.js';
import { going } from './going.js';
import { host } from './host.svelte.js';
import { dueBy } from './model.js';
import { HOST_SWITCHES, type HostSwitch, RANDOM_ID } from './presets.js';

/** Once, at start: what the host is, then its switches and notifications. In a plain browser nothing changes. */
export async function loadHost(): Promise<void> {
	try {
		host.setInfo(await askInfo());
	} catch {
		return;
	}
	await refreshHost();
}

/** reads the host's switches and notifications again (at start, and when the page shows: Android settings changed) */
export async function refreshHost(): Promise<void> {
	await Promise.all([
		...HOST_SWITCHES.filter((name) => host.offers(name)).map(readSwitch),
		checkNotifications()
	]);
}

async function readSwitch(name: HostSwitch): Promise<void> {
	try {
		host.setSwitch(name, await hostSwitch(name));
	} catch {
		// the host lost the call: the switch keeps what it showed
	}
}

/** a host switch in Settings: shows the change at once, then what the host says (the bubble: false when not allowed) */
export async function setHostSwitch(name: HostSwitch, on: boolean): Promise<void> {
	const before = host.switches[name];
	host.setSwitch(name, on);
	try {
		host.setSwitch(name, await hostSwitch(name, on));
	} catch {
		host.setSwitch(name, before);
	}
}

/** asks whether alarms can ring while the app is closed (`open`: after showing the system setting) */
export async function checkNotifications(open = false): Promise<void> {
	if (!host.offers('notifications')) return;
	try {
		host.setNotificationsAllowed(await askNotifications(open));
	} catch {
		// unknown: the warning stays as it was
	}
}

/** the warning's "Turn on notifications": the system setting (ffNotifCheck follows when the user comes back) */
export function openNotifications(): Promise<void> {
	return checkNotifications(true);
}

/** Once, after loadHost (and after the timers restored): an alarm dismissed from its notification while closed. */
export async function takeDismissOnce(): Promise<void> {
	if (!host.offers('takeDismiss')) return;
	try {
		const at = await takeDismiss();
		if (at > 0) ffDismissDone(at);
	} catch {
		// nothing to take
	}
}

/** a running random timer whose time is up (the page sleeps in the background): finished at its end */
function finishDueRandom(upTo: number): void {
	if (randomTimer.phase === 'running' && randomTimer.endAt <= upTo)
		timerLog.finish(randomTimer.logId, 'completed', randomTimer.endAt);
}

/** a running custom timer whose time is up: finished at its end */
function finishDueTimer(id: string, upTo: number): void {
	const t = timers.list.find((each) => each.id === id);
	if (t?.state === 'running' && t.endAt <= upTo) timerLog.finish(t.id, 'completed', t.endAt);
}

/**
 * window.ffStopFromBubble: a tap on Android's floating bubble stops the timer it shows (RANDOM_ID, a timer's id or a
 * ringing alarm's).
 * The page's timers wait while the app is in the background, so one whose time is up may still say running: it
 * finished (logged at its end), and the tap dismisses it.
 */
export function ffStopFromBubble(id: unknown, now = Date.now()): void {
	const which = asString(id);
	if (which === RANDOM_ID) {
		finishDueRandom(now);
		if (randomTimer.phase !== 'idle') randomTimer.stop(now);
		return;
	}
	const t = timers.list.find((each) => each.id === which);
	if (!t) return;
	const done = t.state === 'ringing' || (t.state === 'running' && t.endAt <= now);
	if (!done) timers.cancel(t.id, now);
	// an alarm's countdown past its time: the alarms log it and arm the next
	else if (t.alarm !== undefined && t.state === 'running') alarms.dismissDue(now);
	else {
		finishDueTimer(t.id, now);
		timers.dismiss(t.id, now);
	}
}

/**
 * window.ffDismissDone: Dismiss on Android's alarm notification ends everything due up to `upTo` (epoch ms; now when
 * missing) and everything ringing: the random timer, the custom timers and the alarms. Returns how many it ended.
 */
export function ffDismissDone(upTo?: unknown, now = Date.now()): number {
	const until = asNumber(Number(upTo)) || now;
	const due = dueBy(going(), until);
	let ended = 0;
	if (due.random) {
		finishDueRandom(until);
		randomTimer.stop(now);
		ended++;
	}
	for (const id of due.timers) {
		finishDueTimer(id, until);
		timers.dismiss(id, now);
		ended++;
	}
	return ended + alarms.dismissDue(until);
}

/** window.ffNotifCheck: Android, back from the notification settings: shows or hides the warning */
export function ffNotifCheck(): void {
	void checkNotifications();
}
