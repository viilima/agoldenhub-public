import { expect, test } from 'vitest';
import {
	callAnswer,
	estimatedEnd,
	formatMs,
	fusePercent,
	leftMs,
	normalize,
	pickTotal,
	rangeSeconds,
	restoredPhase,
	split,
	toggleAction
} from '#lib/components/random/model.js';

test('normalize carries seconds into minutes and drops what is not a whole positive number', () => {
	expect(normalize(0, 90)).toEqual({ minutes: 1, seconds: 30 });
	expect(normalize(2, 5)).toEqual({ minutes: 2, seconds: 5 });
	expect(normalize(1.7, 59.9)).toEqual({ minutes: 1, seconds: 59 });
	expect(normalize(-3, -5)).toEqual({ minutes: 0, seconds: 0 });
	expect(normalize(NaN, 10)).toEqual({ minutes: 0, seconds: 10 });
});

test('split turns seconds into minutes and seconds', () => {
	expect(split(600)).toEqual({ minutes: 10, seconds: 0 });
	expect(split(20)).toEqual({ minutes: 0, seconds: 20 });
});

test('rangeSeconds puts the shorter end first and never goes under a second', () => {
	expect(rangeSeconds({ minM: 1, minS: 30, maxM: 4, maxS: 30 })).toEqual([90, 270]);
	expect(rangeSeconds({ minM: 4, minS: 0, maxM: 1, maxS: 0 })).toEqual([60, 240]);
	expect(rangeSeconds({ minM: 0, minS: 0, maxM: 0, maxS: 0 })).toEqual([1, 1]);
});

test('pickTotal is anywhere in the range, in ms', () => {
	expect(pickTotal([90, 270], () => 0)).toBe(90_000);
	expect(pickTotal([90, 270], () => 0.5)).toBe(180_000);
	expect(pickTotal([90, 270], () => 0.999999)).toBe(270_000);
});

test('formatMs shows mm:ss, hours when there are any, and counts a started second', () => {
	expect(formatMs(90_000)).toBe('01:30');
	expect(formatMs(89_001)).toBe('01:30');
	expect(formatMs(0)).toBe('00:00');
	expect(formatMs(-5)).toBe('00:00');
	expect(formatMs(3_723_000)).toBe('1:02:03');
});

test('leftMs: from the end while running, what was left while paused, none otherwise', () => {
	const run = { endAt: 10_000, remain: 4000 };
	expect(leftMs({ ...run, phase: 'running' }, 7000)).toBe(3000);
	expect(leftMs({ ...run, phase: 'running' }, 12_000)).toBe(0);
	expect(leftMs({ ...run, phase: 'paused' }, 99_999)).toBe(4000);
	expect(leftMs({ ...run, phase: 'idle' }, 0)).toBe(0);
	expect(leftMs({ ...run, phase: 'ringing' }, 0)).toBe(0);
});

test('fusePercent is what is left of the whole, 0–100', () => {
	expect(fusePercent(30, 120)).toBe(25);
	expect(fusePercent(200, 100)).toBe(100);
	expect(fusePercent(-1, 100)).toBe(0);
	expect(fusePercent(5, 0)).toBe(100);
});

test('estimatedEnd: start minute plus the length (a started minute whole), or the end rounded up', () => {
	const at = (h: number, m: number, s = 0): number => Date.UTC(2026, 0, 1, h, m, s);
	// 15 min started at 10:03:40 shows 10:18
	expect(estimatedEnd({ startedAt: at(10, 3, 40), total: 15 * 60_000, endAt: 0 })).toBe(at(10, 18));
	// 14 min 30 s counts as 15
	expect(estimatedEnd({ startedAt: at(12, 3), total: 14.5 * 60_000, endAt: 0 })).toBe(at(12, 18));
	// paused before: the end, rounded up
	expect(estimatedEnd({ startedAt: null, total: 60_000, endAt: at(9, 1, 1) })).toBe(at(9, 2));
});

test('toggleAction: Start, Pause, Resume, and Dismiss while it rings', () => {
	expect(toggleAction('idle')).toBe('start');
	expect(toggleAction('running')).toBe('pause');
	expect(toggleAction('paused')).toBe('resume');
	expect(toggleAction('ringing')).toBe('stop');
});

test('callAnswer: busy while one goes, else started with auto, else ready', () => {
	expect(callAnswer('running', true)).toBe('busy');
	expect(callAnswer('paused', false)).toBe('busy');
	expect(callAnswer('idle', true)).toBe('started');
	expect(callAnswer('ringing', true)).toBe('started');
	expect(callAnswer('idle', false)).toBe('ready');
});

test('restoredPhase: a paused one goes on, a running one only if it has not ended', () => {
	expect(restoredPhase({ state: 'paused', endAt: 0 }, 100)).toBe('paused');
	expect(restoredPhase({ state: 'running', endAt: 200 }, 100)).toBe('running');
	expect(restoredPhase({ state: 'running', endAt: 100 }, 100)).toBeNull();
});
