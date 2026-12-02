import { expect, test } from 'vitest';
import { setupTexts } from '../src/setup-texts.js';

test('English and French have the same words', () => {
	expect(Object.keys(setupTexts('fr')).sort()).toEqual(Object.keys(setupTexts()).sort());
	expect(setupTexts().title).toBe('Start setup');
	expect(setupTexts('fr').title).toBe('Configuration de départ');
});
