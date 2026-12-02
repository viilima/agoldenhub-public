import { expect, test } from 'vitest';
import { updateTexts } from '../../src/updates/texts.js';

/** each word's kind; a function word as how many arguments it takes and what it gives (called with 1 for each) */
function shape(value: unknown): unknown {
	if (typeof value === 'function') {
		const args: number[] = Array.from({ length: value.length }, () => 1);
		const result: unknown = Reflect.apply(value, undefined, args);
		return `function(${value.length}) → ${typeof result}`;
	}
	if (typeof value === 'object' && value !== null)
		return Object.fromEntries(
			Object.entries(value)
				.sort(([a], [b]) => a.localeCompare(b))
				.map(([key, word]) => [key, shape(word)])
		);
	return typeof value;
}

test('English and French have the same keys, and each function word takes the same arguments', () => {
	expect(shape(updateTexts('aGoldenNoise', true))).toEqual(
		shape(updateTexts('aGoldenNoise', false))
	);
});

test('French is picked when asked', () => {
	expect(updateTexts('aGoldenNoise', true).checking).toBe('Recherche…');
});

test('the install permission names the app, in both languages', () => {
	expect([
		updateTexts('aGoldenSpecs', false).errors.permission,
		updateTexts('aGoldenSpecs', true).errors.permission
	]).toEqual([
		'Allow installs from aGoldenSpecs, then try again.',
		'Autorisez les installations depuis aGoldenSpecs, puis réessayez.'
	]);
});
