import { afterEach, expect, test } from 'vitest';
import { settingsSteps } from '#lib/components/setup/index.js';

afterEach(() => {
	delete window.HUBW;
});

test('Claude, Display, aGoldenHub, the save folder (inside the app only); Updates only inside the app', () => {
	expect(settingsSteps().map((s) => s.title)).toEqual([
		'Claude',
		'Display',
		'aGoldenHub',
		'Where files are saved'
	]);
	expect(settingsSteps()[3]?.ready?.()).toBe(false);
	window.HUBW = { call: () => Promise.resolve({}) };
	expect(settingsSteps()[3]?.ready?.()).toBe(true);
	expect(settingsSteps()).toHaveLength(5);
});
