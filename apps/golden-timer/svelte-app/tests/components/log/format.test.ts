import { expect, test } from 'vitest';
import {
	clockEnd,
	clockLength,
	clockSetEnd,
	clockStart,
	dayStart,
	dayText,
	estimatedEnd,
	hum,
	nextMidnight,
	setEnd,
	weekStart
} from '#lib/components/log/format.js';
import { dec, HOUR, MIN } from './fixtures.js';

const WORDS = { h: 'h', min: 'min', s: 's', today: 'Today', yesterday: 'Yesterday' };
const time = (h: number, m: number): string =>
	new Date(2026, 0, 1, h, m).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

test('a length in words drops seconds once it has hours', () => {
	expect(hum(0, WORDS)).toBe('0 s');
	expect(hum(12_000, WORDS)).toBe('12 s');
	expect(hum(4 * MIN + 30_000, WORDS)).toBe('4 min 30 s');
	expect(hum(HOUR + 5 * MIN + 30_000, WORDS)).toBe('1 h 5 min');
	expect(hum(2 * HOUR, WORDS)).toBe('2 h');
});

test('a length as a clock rounds seconds up and shows hours only when there are some', () => {
	expect(clockLength(270_000)).toBe('04:30');
	expect(clockLength(1)).toBe('00:01');
	expect(clockLength(HOUR + 5 * MIN)).toBe('1:05:00');
});

test('a start rounds down to the minute and an end up', () => {
	const t = dec(2, 10, 3) + 40_000;
	expect(clockStart(t, 'en-US')).toBe(time(10, 3));
	expect(clockEnd(t, 'en-US')).toBe(time(10, 4));
});

test('the set end is the start shown plus the length, its seconds a whole minute', () => {
	const start = dec(2, 12, 3) + 50_000;
	expect(setEnd(start, 14 * MIN + 30_000)).toBe(dec(2, 12, 18));
	expect(clockSetEnd(start, 15 * MIN, 'en-US')).toBe(time(12, 18));
});

test('a running timer never paused is due at its set end; a paused one when it is due', () => {
	const start = dec(2, 12, 3);
	expect(estimatedEnd(start, 15 * MIN, 0, dec(2, 12, 30), 'en-US')).toBe(time(12, 18));
	expect(estimatedEnd(start, 15 * MIN, MIN, dec(2, 12, 30), 'en-US')).toBe(time(12, 30));
});

test('days start at midnight, weeks on Monday', () => {
	expect(dayStart(dec(2, 15, 30))).toBe(dec(2, 0));
	expect(nextMidnight(dec(2, 15))).toBe(dec(3, 0));
	expect(nextMidnight(dec(2, 0))).toBe(dec(3, 0));
	expect(weekStart(dec(2, 15))).toBe(new Date(2026, 10, 30).getTime());
	expect(weekStart(dec(6, 15))).toBe(new Date(2026, 10, 30).getTime());
	expect(weekStart(dec(7, 1))).toBe(dec(7, 0));
});

test('a day is today, yesterday, a date, or a date with its year', () => {
	const now = dec(2, 12);
	expect(dayText(dec(2, 1), now, WORDS, 'en-US')).toBe('Today');
	expect(dayText(dec(1, 23), now, WORDS, 'en-US')).toBe('Yesterday');
	expect(dayText(dec(1, 23) - 2 * 86_400_000, now, WORDS, 'en-US')).toBe('Nov 29');
	expect(dayText(new Date(2025, 11, 2).getTime(), now, WORDS, 'en-US')).toBe('Dec 2, 2025');
});
