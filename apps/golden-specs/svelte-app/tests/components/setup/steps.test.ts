import { afterEach, expect, test } from 'vitest';
import { settingsSteps } from '#lib/components/setup/index.js';

afterEach(() => {
	delete window.HUBW;
});

test('the Settings cards in order; the save folder and Updates only inside the app', () => {
	expect(settingsSteps().map((s) => s.title)).toEqual([
		'Claude',
		'Saved reports',
		'Display',
		'aGoldenHub',
		'Where files are saved'
	]);
	expect(settingsSteps()[4]?.ready?.()).toBe(false);
	window.HUBW = { call: () => Promise.resolve({}) };
	expect(settingsSteps()[4]?.ready?.()).toBe(true);
	expect(settingsSteps()).toHaveLength(6);
});
