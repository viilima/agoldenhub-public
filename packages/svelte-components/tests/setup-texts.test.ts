import { expect, test } from 'vitest';
import { setupTexts } from '../src/setup-texts.js';

test('English and French have the same words', () => {
	expect(Object.keys(setupTexts(true)).sort()).toEqual(Object.keys(setupTexts(false)).sort());
	expect(setupTexts(false).title).toBe('Start setup');
	expect(setupTexts(true).title).toBe('Configuration de départ');
});
