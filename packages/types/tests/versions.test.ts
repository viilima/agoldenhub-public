import { describe, expect, test } from 'vitest';
import { compareVersions, tidyVersion } from '../src/versions.js';

describe('compareVersions', () => {
	test.each([
		['1.10.0', '1.9.0', 1],
		['v1.2', '1.2.0', 0],
		['1.2', '1.2.1', -1],
		['2', '1.99.99', 1],
		['v2.0.0', 'v2', 0],
		['1.0.10', '1.0.9', 1],
		['', '', 0],
		['', '0.0.1', -1],
		// parts that aren't numbers count as 0; a number prefix is read
		['1.x', '1.0', 0],
		['1.2-beta', '1.2', 0],
		['1.3rc1', '1.2', 1]
	])('%j vs %j is %d', (a, b, expected) => {
		expect(compareVersions(a, b)).toBe(expected);
		expect(compareVersions(b, a)).toBe(-expected || 0);
	});

	test('only one leading v is dropped', () => {
		expect(compareVersions('vv1', '0')).toBe(0);
	});
});

describe('tidyVersion', () => {
	test.each([
		['v1.2.0', '1.2'],
		['1.0.0.0', '1.0'],
		['1.0', '1.0'],
		['1', '1'],
		['1.2.3', '1.2.3'],
		['1.2.0.3', '1.2.0.3'],
		['  v3.1.0  ', '3.1'],
		['', ''],
		[null, ''],
		[undefined, '']
	])('%j -> %j', (version, expected) => {
		expect(tidyVersion(version)).toBe(expected);
	});
});

test('a capital V prefix is stripped too', () => {
	expect(compareVersions('V1.2.0', '1.2')).toBe(0);
	expect(tidyVersion('V1.2.0')).toBe('1.2');
});
