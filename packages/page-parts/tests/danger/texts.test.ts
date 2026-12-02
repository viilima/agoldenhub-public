import { expect, test } from 'vitest';
import { dangerTexts } from '#lib/components/danger/texts.js';

test('English and French have the same words', () => {
	expect(Object.keys(dangerTexts(true)).sort()).toEqual(Object.keys(dangerTexts(false)).sort());
	expect(dangerTexts(false).heading).toBe('Danger zone');
	expect(dangerTexts(true).heading).toBe('Zone de danger');
});

test('pressMore counts in the right grammar', () => {
	expect(dangerTexts(false).pressMore(1)).toBe('Press 1 more time');
	expect(dangerTexts(false).pressMore(2)).toBe('Press 2 more times');
	expect(dangerTexts(true).pressMore(1)).toBe('Appuyez encore 1 fois');
	expect(dangerTexts(true).pressMore(2)).toBe('Appuyez encore 2 fois');
});
