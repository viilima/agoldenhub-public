import { expect, test } from 'vitest';
import { settingsSteps } from '#lib/components/setup/steps.js';
import { hub } from '#lib/state/index.js';

test('the Settings cards, in the order Settings shows them, Updates last', () => {
	expect(settingsSteps.map((step) => step.title)).toEqual([
		'General',
		'Claude',
		'Display',
		'Updates'
	]);
});

test('General is rows without a card of their own, the rest are cards', () => {
	expect(settingsSteps.map((step) => !!step.boxed)).toEqual([true, false, false, false]);
});

test('General waits for the app list; the others are always ready', () => {
	const [general, ...rest] = settingsSteps;
	hub.hasList = false;
	expect(general?.ready?.()).toBe(false);
	hub.hasList = true;
	expect(general?.ready?.()).toBe(true);
	for (const step of rest) expect(step.ready).toBeUndefined();
});
