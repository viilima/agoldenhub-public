import { afterEach, expect, test } from 'vitest';
import { settingsSteps } from '#lib/components/setup/index.js';

afterEach(() => {
	delete window.HUBW;
});

test('Display and aGoldenHub; Updates only inside the app', () => {
	expect(settingsSteps().map((s) => s.title)).toEqual(['Display', 'aGoldenHub']);
	window.HUBW = { call: () => Promise.resolve({}) };
	expect(settingsSteps()).toHaveLength(3);
});
