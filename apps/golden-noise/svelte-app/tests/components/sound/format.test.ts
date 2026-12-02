import { expect, test } from 'vitest';
import { db, formatValue, hz } from '#lib/components/sound/format.js';

test('frequencies read in Hz below 1 kHz, kHz with one decimal below 10 kHz, whole kHz above', () => {
	expect(hz(120.4)).toBe('120 Hz');
	expect(hz(1500)).toBe('1.5 kHz');
	expect(hz(12000)).toBe('12 kHz');
});

test('decibels carry their sign and drop a trailing .0', () => {
	expect(db(3)).toBe('+3 dB');
	expect(db(-4.5)).toBe('-4.5 dB');
	expect(db(0)).toBe('0 dB');
});

test('the cuts read Off at their ends', () => {
	expect(formatValue('low', 10)).toBe('Off');
	expect(formatValue('low', 40)).toBe('40 Hz');
	expect(formatValue('high', 20000)).toBe('Off');
	expect(formatValue('high', 8000)).toBe('8.0 kHz');
});

test('the character sliders name their resting place', () => {
	expect(formatValue('width', 0)).toBe('Mono');
	expect(formatValue('space', 0)).toBe('Off');
	expect(formatValue('warmth', 30)).toBe('30%');
	expect(formatValue('bits', 16)).toBe('Full');
	expect(formatValue('bits', 8)).toBe('8 bit');
	expect(formatValue('hold', 1)).toBe('Full');
	expect(formatValue('hold', 3)).toBe('÷3');
});

test('colour, density and middle width read as their unit', () => {
	expect(formatValue('tilt', -6)).toBe('-6 dB/oct');
	expect(formatValue('tilt', 3)).toBe('+3 dB/oct');
	expect(formatValue('density', 731.4)).toBe('731 /s');
	expect(formatValue('midQ', 0.5)).toBe('Wide 0.5');
	expect(formatValue('midQ', 1)).toBe('Medium 1.0');
	expect(formatValue('midQ', 4)).toBe('Narrow 4.0');
});
