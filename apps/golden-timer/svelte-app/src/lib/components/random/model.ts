// The random timer's logic: pure functions. The time (`now`) and the randomness (`random`) come in as arguments.
import { SHORTEST_SECONDS } from './presets.js';

export type Phase = 'idle' | 'running' | 'paused' | 'ringing';

export interface MinutesSeconds {
	readonly minutes: number;
	readonly seconds: number;
}

/** whole, non-negative minutes and seconds, the seconds under 60 (0 min 90 s → 1 min 30 s) */
export function normalize(minutes: number, seconds: number): MinutesSeconds {
	const whole = (value: number): number =>
		Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
	const total = whole(minutes) * 60 + whole(seconds);
	return { minutes: Math.floor(total / 60), seconds: total % 60 };
}

/** seconds → minutes and seconds (a quick range's ends) */
export const split = (totalSeconds: number): MinutesSeconds => normalize(0, totalSeconds);

/** the range in seconds, shortest first, each end at least a second */
export function rangeSeconds(range: {
	minM: number;
	minS: number;
	maxM: number;
	maxS: number;
}): readonly [number, number] {
	const seconds = (minutes: number, rest: number): number =>
		Math.max(SHORTEST_SECONDS, minutes * 60 + rest);
	const a = seconds(range.minM, range.minS);
	const b = seconds(range.maxM, range.maxS);
	return [Math.min(a, b), Math.max(a, b)];
}

/** a length anywhere in the range, in ms */
export function pickTotal(range: readonly [number, number], random: () => number): number {
	const [shortest, longest] = range;
	return Math.round((shortest + random() * (longest - shortest)) * 1000);
}

/** ms → "mm:ss", or "h:mm:ss" from an hour; a started second counts as a whole one */
export function formatMs(ms: number): string {
	const total = Math.ceil(Math.max(0, ms) / 1000);
	const hours = Math.floor(total / 3600);
	const minutes = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
	const seconds = String(total % 60).padStart(2, '0');
	return hours ? `${hours}:${minutes}:${seconds}` : `${minutes}:${seconds}`;
}

/** ms still to go */
export function leftMs(run: { phase: Phase; endAt: number; remain: number }, now: number): number {
	if (run.phase === 'running') return Math.max(0, run.endAt - now);
	if (run.phase === 'paused') return Math.max(0, run.remain);
	return 0;
}

/** how much of the fuse is left, 0–100 */
export function fusePercent(left: number, total: number): number {
	return total > 0 ? Math.max(0, Math.min(100, (left / total) * 100)) : 100;
}

const MINUTE = 60_000;

/**
 * When it is done, to the minute, as the earlier app showed it. Never paused: the start (rounded down) plus the
 * length (a started minute counts whole), so a 15 min timer started at 10:03 shows 10:18. Else: the end, rounded up.
 */
export function estimatedEnd(run: {
	startedAt: number | null;
	total: number;
	endAt: number;
}): number {
	if (run.startedAt === null) return Math.ceil(run.endAt / MINUTE) * MINUTE;
	return Math.floor(run.startedAt / MINUTE) * MINUTE + Math.ceil(run.total / MINUTE) * MINUTE;
}

/** what Start (and Enter) does in each phase */
export function toggleAction(phase: Phase): 'start' | 'pause' | 'resume' | 'stop' {
	if (phase === 'ringing') return 'stop';
	if (phase === 'running') return 'pause';
	if (phase === 'paused') return 'resume';
	return 'start';
}

/** the answer to "you won your call": a timer is already going, it starts (auto), or it waits for Start */
export function callAnswer(phase: Phase, auto: boolean): 'started' | 'ready' | 'busy' {
	if (phase === 'running' || phase === 'paused') return 'busy';
	return auto ? 'started' : 'ready';
}

/** a saved timer picked up after a reload; one that ended while the app was closed is gone */
export function restoredPhase(
	saved: { state: 'running' | 'paused'; endAt: number },
	now: number
): 'running' | 'paused' | null {
	if (saved.state === 'paused') return 'paused';
	return saved.endAt > now ? 'running' : null;
}
