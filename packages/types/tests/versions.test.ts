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
		['2.100', '2.99', 1],
		['10.0', '9.9.9', 1],
		['0.0.1', '0', 1],
		['1.2.0.0.0.1', '1.2', 1],
		// leading zeros and empty parts read as numbers
		['1.02', '1.2', 0],
		['1..2', '1.0.2', 0],
		['1.2.', '1.2', 0],
		['', '', 0],
		['', '0.0.1', -1],
		// parts that aren't numbers count as 0; a number prefix is read
		['1.x', '1.0', 0],
		['1.2-beta', '1.2', 0],
		['1.3rc1', '1.2', 1],
		['garbage', '', 0],
		['latest', '0.0.1', -1],
		['1e3', '1', 0],
		['0x10', '0', 0],
		// trailing whitespace (a version read from a file) is harmless
		['1.2.0\n', '1.2', 0]
	])('%j vs %j is %d', (a, b, expected) => {
		expect(compareVersions(a, b)).toBe(expected);
		expect(compareVersions(b, a)).toBe(-expected || 0);
	});

	test('only one leading v is dropped', () => {
		expect(compareVersions('vv1', '0')).toBe(0);
	});

	test('sorts a shuffled list into release order', () => {
		const ordered = [
			'0.0.1',
			'0.1',
			'v0.9.9',
			'1',
			'1.0.1',
			'1.2',
			'1.10',
			'v1.10.1',
			'2.0.0',
			'10'
		];
		const shuffled = [...ordered.slice(5), ...ordered.slice(0, 5).reverse()];
		expect(shuffled.sort(compareVersions)).toEqual(ordered);
	});

	describe('is a consistent ordering', () => {
		const versions = [
			'',
			'0',
			'0.0.1',
			'v0.1',
			'1',
			'1.0',
			'v1.0.0',
			'1.0.1',
			'1.2',
			'1.2-beta',
			'1.10',
			'2',
			'v2.0.1',
			'10.0',
			'x.y'
		];
		const pairs = versions.flatMap((a) => versions.map((b) => [a, b] as const));

		test('answers only -1, 0 or 1, and swapping the two flips the sign', () => {
			for (const [a, b] of pairs) {
				const ab = compareVersions(a, b);
				expect([-1, 0, 1]).toContain(ab);
				expect(compareVersions(b, a)).toBe(-ab || 0);
			}
		});

		test('every version equals itself', () => {
			for (const v of versions) expect(compareVersions(v, v)).toBe(0);
		});

		test('transitive: a > b and b > c means a > c', () => {
			for (const [a, b] of pairs) {
				for (const c of versions) {
					if (compareVersions(a, b) > 0 && compareVersions(b, c) > 0) {
						expect(compareVersions(a, c), `${a} > ${b} > ${c}`).toBe(1);
					}
				}
			}
		});
	});

	// BUG (packages/types/src/versions.ts:7): the suffix is cut per dot-separated part, so a dot inside a
	// pre-release or build suffix adds a version part. "1.2.0-rc.1" then reads as 1.2.0.1, newer than the release
	// "1.2.0": someone on the release candidate is never offered the release (updatable = latest > installed).
	// Whether pre-releases count as older (semver) or equal (the "1.2-beta" case above), they are never newer.
	test.fails.each([
		['1.2.0-rc.1', '1.2.0'],
		['1.2.0-beta.2', '1.2.0'],
		['v2.0.0-alpha.1', 'v2.0.0']
	])('a pre-release %j is not newer than its release %j', (pre, release) => {
		expect(compareVersions(pre, release)).toBeLessThanOrEqual(0);
	});

	// BUG (same place): semver build metadata ("+build.5") must not change the order
	test.fails('build metadata is ignored', () => {
		expect(compareVersions('1.2.0+build.5', '1.2.0')).toBe(0);
	});

	// BUG (packages/types/src/versions.ts:5): tidyVersion trims before dropping the "v", compareVersions does not,
	// so " v2.0" reads as 0 and is older than "1.0"
	test.fails('surrounding whitespace before the v is ignored, as tidyVersion does', () => {
		expect(compareVersions(' v2.0', '1.0')).toBe(1);
	});
});

describe('tidyVersion', () => {
	test.each([
		['v1.2.0', '1.2'],
		['1.0.0.0', '1.0'],
		['0.0.0', '0.0'],
		['1.0', '1.0'],
		['1', '1'],
		['v1', '1'],
		['1.2.3', '1.2.3'],
		['1.2.0.3', '1.2.0.3'],
		['1.2.00', '1.2.00'],
		['1.2.0-beta', '1.2.0-beta'],
		['  v3.1.0  ', '3.1'],
		['1.2.0\n', '1.2'],
		['vv1.0.0', 'v1.0'],
		['v', ''],
		['', ''],
		[null, ''],
		[undefined, '']
	])('%j -> %j', (version, expected) => {
		expect(tidyVersion(version)).toBe(expected);
	});

	test.each(['v1.2.0', '1.0.0.0', '  v3.1.0 ', '1.10.3', '2', 'v0.0.0'])(
		'%j: tidying twice changes nothing, and the tidy one compares equal',
		(version) => {
			const tidy = tidyVersion(version);
			expect(tidyVersion(tidy)).toBe(tidy);
			expect(compareVersions(tidy, version.trim())).toBe(0);
		}
	);
});
