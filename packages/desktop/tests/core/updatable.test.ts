import { describe, expect, test } from 'vitest';
import { needsUpdate } from '../../src/core/updatable.js';

describe('needsUpdate', () => {
	const app = { here: true, installed: true, selfUpdates: false, latest: '1.3', version: '1.2' };

	test('installed here, not self-updating, newer release', () => {
		expect(needsUpdate(app)).toBe(true);
		expect(needsUpdate({ ...app, latest: 'v1.10', version: '1.9.0' })).toBe(true);
	});

	test.each([
		['self-updating', { selfUpdates: true }],
		['no release known', { latest: '' }],
		['installed version unknown', { version: '' }],
		['not installed', { installed: false }],
		['not on this device', { here: false }],
		['same version', { latest: 'v1.2.0' }],
		['installed is newer', { latest: '1.1' }]
	])('false when %s', (_, change) => {
		expect(needsUpdate({ ...app, ...change })).toBe(false);
	});
});
