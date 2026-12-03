import { expect, test } from 'vitest';
import { OTHER_APPS } from '#lib/components/hub/apps.js';

test('the other apps come from aGoldenHub’s catalog, without the hub and without aGoldenNoise', () => {
	expect(OTHER_APPS.length).toBeGreaterThan(5);
	expect(OTHER_APPS.map((a) => a.title)).not.toContain('aGoldenNoise');
	expect(OTHER_APPS.map((a) => a.title)).not.toContain('aGoldenHub');
	expect(OTHER_APPS.every((a) => a.title && a.line)).toBe(true);
});
