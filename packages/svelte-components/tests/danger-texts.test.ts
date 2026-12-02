import { expect, test } from 'vitest';
import { dangerTexts } from '../src/danger-texts.js';

test('English and French have the same words', () => {
	expect(Object.keys(dangerTexts('fr')).sort()).toEqual(Object.keys(dangerTexts()).sort());
	expect(dangerTexts().heading).toBe('Danger zone');
	expect(dangerTexts('fr').heading).toBe('Zone de danger');
});

test('pressMore counts in the right grammar', () => {
	expect(dangerTexts().pressMore(1)).toBe('Press 1 more time');
	expect(dangerTexts().pressMore(2)).toBe('Press 2 more times');
	expect(dangerTexts('fr').pressMore(1)).toBe('Appuyez encore 1 fois');
	expect(dangerTexts('fr').pressMore(2)).toBe('Appuyez encore 2 fois');
});
