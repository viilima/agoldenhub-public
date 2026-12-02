import { expect, test } from 'vitest';
import {
	parseCollapsed,
	parseDayNames,
	parseFilterCats,
	parseHistRange,
	parsePieRange
} from '#lib/components/log/saved.js';

test('the category filter keeps text ids, each once', () => {
	expect(parseFilterCats(['break', 'lunch', 'break', 3, null])).toEqual(['break', 'lunch']);
});

test('a category filter that is no list is all categories', () => {
	for (const value of [null, 'break', { break: true }]) expect(parseFilterCats(value)).toEqual([]);
});

test('folded days keep only keys saved true', () => {
	expect(parseCollapsed({ 'Wed Dec 02 2026': true, 'Tue Dec 01 2026': 1, x: 'yes' })).toEqual({
		'Wed Dec 02 2026': true
	});
});

test('folded days that are no object are none', () => {
	for (const value of [null, [], 'x', 4]) expect(parseCollapsed(value)).toEqual({});
});

test('day names keep non-empty text, trimmed', () => {
	expect(parseDayNames({ a: ' Big day ', b: '  ', c: 5 })).toEqual({ a: 'Big day' });
});

test('day names that are no object are none', () => {
	expect(parseDayNames(null)).toEqual({});
	expect(parseDayNames(['a'])).toEqual({});
});

test('the bar chart takes "30" as text or number, else 7 days', () => {
	expect(parseHistRange('30')).toBe('30');
	expect(parseHistRange(30)).toBe('30');
	for (const value of ['7', 7, null, '14', {}]) expect(parseHistRange(value)).toBe('7');
});

test('the pie takes day, week or life, else today', () => {
	expect(parsePieRange('week')).toBe('week');
	expect(parsePieRange('life')).toBe('life');
	for (const value of ['year', null, 1]) expect(parsePieRange(value)).toBe('day');
});
