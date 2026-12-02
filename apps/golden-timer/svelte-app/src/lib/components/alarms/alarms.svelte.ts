// The alarms at a set time (`ff.alarms`). Each switched-on alarm keeps one countdown in the running timers, to its
// next ring: the timers ring it through time's up (or log it missed when the app was closed long past its time) and
// tell this module, which switches a one-time alarm off and arms the next countdown. Cancel on a countdown switches
// its alarm off.
import { readJson, writeJson } from '@agoldenhub/page';
import { cryptoRandom } from '@agoldenhub/types';
import { newId } from '#lib/state/index.js';
import { lit } from '#lib/components/timesup/index.js';
import { timers } from '#lib/components/timers/index.js';
import {
	type AddError,
	byTime,
	cancelled,
	type HostAlarm,
	hostAlarms,
	newAlarm,
	plan,
	rang,
	settled,
	switched,
	toggleDay,
	upcoming
} from './model.js';
import { ALARMS_KEY, DEFAULT_TIME } from './presets.js';
import { type Alarm, parseAlarms } from './saved.js';
import { texts } from './texts.js';

/** its countdown's name: "⏰ Wake up · 07:30" */
const label = (alarm: Alarm): string => texts.label(alarm.name || texts.unnamed, alarm.time);

class Alarms {
	/** as saved, in the order they were added */
	list = $state.raw<readonly Alarm[]>([]);
	/** the form (not saved) */
	time = $state(DEFAULT_TIME);
	name = $state('');
	days = $state.raw<readonly number[]>([]);
	error = $state<AddError | null>(null);

	/** what the card lists: earliest time of day first */
	sorted = $derived(byTime(this.list));

	constructor() {
		this.list = parseAlarms(readJson(ALARMS_KEY));
	}

	/**
	 * Once, at start, before timers.restore(): reads the alarms and connects to the timers, so the countdowns that rang
	 * or were missed while the app was closed reach it; the timers' restore then arms what is next.
	 */
	restore(now = Date.now()): void {
		this.list = parseAlarms(readJson(ALARMS_KEY));
		this.time = DEFAULT_TIME;
		this.name = '';
		this.days = [];
		this.error = null;
		timers.connectAlarms({
			rang: (id, at) => {
				this.#edit(id, (a) => rang(a, at));
			},
			cancelled: (id, at) => {
				this.#edit(id, (a) => cancelled(a, at));
			},
			rearm: (at) => {
				this.#arm(at);
			}
		});
		if (timers.restored) this.#arm(now);
	}

	toggleDay(day: number): void {
		this.days = toggleDay(this.days, day);
	}

	/** Add alarm: switched on, the form cleared (its time stays) */
	add(now = Date.now(), random: () => number = cryptoRandom): void {
		const made = newAlarm(
			{ time: this.time, name: this.name, days: this.days },
			this.list.length,
			newId(now, random),
			now
		);
		if ('error' in made) {
			this.error = made.error;
			return;
		}
		this.error = null;
		this.name = '';
		this.days = [];
		lit();
		this.#save([...this.list, made.alarm]);
		this.#arm(now);
	}

	/** its switch */
	setOn(id: string, on: boolean, now = Date.now()): void {
		this.#edit(id, (a) => switched(a, on, now));
		this.#arm(now);
	}

	/** Delete: its countdown ends (unless it rings) */
	remove(id: string, now = Date.now()): void {
		this.#save(this.list.filter((a) => a.id !== id));
		this.#arm(now);
	}

	/** when it rings next (null: switched off) */
	next(alarm: Alarm, now: number): number | null {
		return upcoming(alarm, now);
	}

	/** For the host: every alarm time to ring while the app is closed (each repeating alarm's next few). */
	nativeList(now: number): HostAlarm[] {
		return hostAlarms(this.list, timers.shown, now, label);
	}

	/** The alarm notification's Dismiss: every alarm ringing or due by `upTo` ends. Returns how many. */
	dismissDue(upTo: number, now = Date.now()): number {
		return timers.dismissAlarmsDue(upTo, now);
	}

	/** gives each switched-on alarm its countdown, ends those of alarms switched off or deleted */
	#arm(now: number): void {
		if (this.list.some((a) => a.last > now)) this.#save(this.list.map((a) => settled(a, now)));
		const { arms, on } = plan(this.list, timers.list, now, label);
		timers.syncAlarms(arms, on, now);
	}

	#edit(id: string, change: (alarm: Alarm) => Alarm): void {
		this.#save(this.list.map((a) => (a.id === id ? change(a) : a)));
	}

	#save(list: readonly Alarm[]): void {
		this.list = list;
		writeJson(ALARMS_KEY, list);
	}
}

export const alarms = new Alarms();
