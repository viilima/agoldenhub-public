import { describe, expect, test } from 'vitest';
import {
	DEFAULT_FORMAT,
	DEFAULT_HOURS,
	FORMAT_INFO,
	FORMATS,
	LENGTHS,
	MAX_HOURS,
	MIN_HOURS,
	MP3_FIRST_SEARCH,
	MP3_WARM_FRAMES
} from '#lib/components/file/presets.js';

// the file's data: the buttons and the default offer lengths the field accepts

describe('lengths', () => {
	test('every length button is inside MIN_HOURS…MAX_HOURS', () => {
		expect(LENGTHS.every((h) => h >= MIN_HOURS && h <= MAX_HOURS)).toBe(true);
	});

	test('the default length is one of the buttons', () => {
		expect(LENGTHS).toContain(DEFAULT_HOURS);
	});
});

describe('formats', () => {
	test('the default is a format with its info', () => {
		expect([FORMATS.includes(DEFAULT_FORMAT), Object.keys(FORMAT_INFO).sort()]).toEqual([
			true,
			[...FORMATS].sort()
		]);
	});

	test('the loop search starts inside the warm-up frames', () => {
		expect(MP3_FIRST_SEARCH).toBeLessThan(MP3_WARM_FRAMES);
	});
});
