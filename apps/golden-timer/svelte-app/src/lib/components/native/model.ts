// The native feature's logic: pure functions. The host's answers, what is going and the time (`now`) come in as
// arguments.
import { asString, asStrings, isRecord } from '@agoldenhub/types';
import type { Phase } from '#lib/components/random/index.js';
import { type HostCall, NEEDS, type Platform, PLATFORMS, RANDOM_ID } from './presets.js';

/** what `info` answered: '' as the platform until a host answered (and always in a plain browser) */
export interface HostInfo {
	readonly platform: Platform | '';
	readonly version: string;
	readonly can: readonly string[];
}

export const NO_HOST: HostInfo = { platform: '', version: '', can: [] };

const isPlatform = (value: unknown): value is Platform =>
	PLATFORMS.some((platform) => platform === value);

/** `info`'s answer; anything it does not say counts as nothing offered */
export function parseInfo(answer: unknown): HostInfo {
	if (!isRecord(answer)) return NO_HOST;
	const platform = answer['platform'];
	return {
		platform: isPlatform(platform) ? platform : '',
		version: asString(answer['version']),
		can: asStrings(answer['can'])
	};
}

/** whether this host answers `call` */
export function offers(info: HostInfo, call: HostCall): boolean {
	const need: { can?: string; platform?: Platform } = NEEDS[call];
	if (need.can !== undefined) return info.can.includes(need.can);
	return info.platform !== '' && info.platform === need.platform;
}

/** one thing that will ring, for `alarms` */
export interface NativeAlarm {
	readonly at: number;
	readonly label: string;
	/** no time shown */
	readonly secret?: boolean;
	/** an alarm at a set time */
	readonly alarm?: boolean;
}

/** a custom timer or an alarm's countdown (`alarm`: the alarm's id), as the host needs it */
export interface GoingTimer {
	readonly id: string;
	readonly label: string;
	readonly state: 'running' | 'paused' | 'ringing';
	readonly endAt: number;
	readonly remain: number;
	readonly alarm?: string;
}

/** a custom timer, not an alarm's countdown (those are the alarms feature's: alarms.nativeList, dismissDue) */
const isCustom = (t: GoingTimer): boolean => t.alarm === undefined;

/** what is going on the page: the random timer, the custom timers and "keep the time secret" */
export interface Going {
	readonly random: {
		readonly phase: Phase;
		readonly endAt: number;
		readonly remain: number;
		readonly label: string;
	};
	readonly timers: readonly GoingTimer[];
	readonly hide: boolean;
}

/** `alarms`' list: the random timer and each custom timer still to ring, then the alarms' (alarms.nativeList) */
export function nativeAlarms(
	going: Going,
	alarms: readonly NativeAlarm[],
	now: number
): NativeAlarm[] {
	const list: NativeAlarm[] = [];
	const { random, hide } = going;
	if (random.phase === 'running' && random.endAt > now)
		list.push({ at: Math.round(random.endAt), label: random.label, secret: hide });
	for (const t of going.timers)
		if (isCustom(t) && t.state === 'running' && t.endAt > now)
			list.push({ at: Math.round(t.endAt), label: t.label, secret: hide });
	return [...list, ...alarms];
}

/** `timerState`'s args: what the bubble, the widget and the notification show */
export interface TimerStateArgs {
	readonly state: 'idle' | 'running' | 'paused' | 'ringing';
	/** when it rings (running), epoch ms */
	readonly end: number;
	/** ms left (paused) */
	readonly remain: number;
	readonly hidden: boolean;
	/** RANDOM_ID or a timer's id; '' when idle */
	readonly id: string;
}

const IDLE: TimerStateArgs = { state: 'idle', end: 0, remain: 0, hidden: false, id: '' };

/**
 * Something ringing first (an alarm too), else the soonest running timer, else a paused one (the random timer first),
 * else idle. An alarm's countdown is no running timer here: it only rings.
 */
export function timerState(going: Going): TimerStateArgs {
	const { random, timers, hide } = going;
	if (random.phase === 'ringing') return { ...IDLE, state: 'ringing', id: RANDOM_ID };
	const ringing = timers.find((t) => t.state === 'ringing');
	if (ringing) return { ...IDLE, state: 'ringing', id: ringing.id };
	const runs = timers
		.filter((t) => isCustom(t) && t.state === 'running')
		.map((t) => ({ end: t.endAt, hidden: false, id: t.id }));
	if (random.phase === 'running') runs.unshift({ end: random.endAt, hidden: hide, id: RANDOM_ID });
	const soonest = runs.reduce<(typeof runs)[number] | undefined>(
		(best, run) => (!best || run.end < best.end ? run : best),
		undefined
	);
	if (soonest) return { ...IDLE, state: 'running', ...soonest, end: Math.round(soonest.end) };
	if (random.phase === 'paused')
		return {
			...IDLE,
			state: 'paused',
			remain: Math.round(random.remain),
			hidden: hide,
			id: RANDOM_ID
		};
	const paused = timers.find((t) => isCustom(t) && t.state === 'paused');
	if (paused) return { ...IDLE, state: 'paused', remain: Math.round(paused.remain), id: paused.id };
	return IDLE;
}

/**
 * Desktop: whether to raise the window (true), put it back (false) or leave it (null). It comes up when something
 * starts ringing and the user wants it (Pop up on top, or Flash); it goes back when nothing rings any more.
 */
export function raiseStep(raised: boolean, ringing: boolean, wanted: boolean): boolean | null {
	if (ringing && !raised && wanted) return true;
	if (!ringing && raised) return false;
	return null;
}

/** what ffDismissDone ends here: the random timer and the custom timers due by `upTo` or ringing (not alarms) */
export function dueBy(going: Going, upTo: number): { random: boolean; timers: string[] } {
	const due = (state: string, endAt: number): boolean =>
		state === 'ringing' || (state === 'running' && endAt <= upTo);
	return {
		random: due(going.random.phase, going.random.endAt),
		timers: going.timers.filter((t) => isCustom(t) && due(t.state, t.endAt)).map((t) => t.id)
	};
}
