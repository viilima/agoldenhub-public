// Keeping the host up to date: what will ring (`alarms`), the timer the bubble shows (`timerState`), the next alarm
// sound (`alarmSound`), Settings → Flash (`flash`), and the desktop window on top while something rings (`raise`).
// Each is sent when what it says changes (not at every clock tick), and only to a host that offers it.
import { alarms } from '#lib/components/alarms/index.js';
import { alarmSounds, timesUp } from '#lib/components/timesup/index.js';
import { raise, sendAlarms, sendAlarmSound, sendFlash, sendTimerState } from './bridge.js';
import { going } from './going.js';
import { host } from './host.svelte.js';
import { nativeAlarms, raiseStep, timerState } from './model.js';

/** a send that skips a value equal to the last one sent; one that failed is sent again at the next change */
function changesOnly<T>(send: (value: T) => Promise<void>): (value: T) => void {
	let last: string | null = null;
	return (value) => {
		const key = JSON.stringify(value);
		if (key === last) return;
		last = key;
		send(value).catch(() => {
			if (last === key) last = null;
		});
	};
}

/** Starts the effects (after `info`, or before: they wait for it). Returns what stops them. */
export function startSync(): () => void {
	return $effect.root(() => {
		const alarmsToHost = changesOnly(sendAlarms);
		const stateToHost = changesOnly(sendTimerState);
		const soundToHost = changesOnly(sendAlarmSound);
		const flashToHost = changesOnly(sendFlash);
		let raised = false;

		$effect(() => {
			if (!host.offers('alarms')) return;
			const now = Date.now();
			alarmsToHost(nativeAlarms(going(), alarms.nativeList(now), now));
		});

		$effect(() => {
			if (host.offers('timerState')) stateToHost(timerState(going()));
		});

		$effect(() => {
			if (!host.offers('alarmSound')) return;
			// the list once read, else what storage keeps (alarmSounds.current(), not reactive)
			const next = alarmSounds.list.find((sound) => sound.id === alarmSounds.next);
			soundToHost(next?.data ?? alarmSounds.current() ?? '');
		});

		$effect(() => {
			if (host.offers('flash')) flashToHost(timesUp.flash);
		});

		$effect(() => {
			if (!host.offers('raise')) return;
			const ringing = timesUp.ringing;
			const wanted = host.front || timesUp.flash;
			const step = raiseStep(raised, ringing, wanted);
			if (step === null) return;
			raised = step;
			// one that failed is sent again at the next change, as changesOnly does
			raise(step).catch(() => {
				if (raised === step) raised = !step;
			});
		});
	});
}
