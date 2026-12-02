import { expect, test } from 'vitest';
import { THEMES } from '@agoldenhub/page';
import { displayTexts } from '../../src/display/texts.js';

test('English and French name every theme', () => {
	for (const french of [false, true]) {
		const { themes } = displayTexts(french);
		expect(Object.keys(themes).sort()).toEqual([...THEMES].sort());
	}
});

test('French has its own words for every row', () => {
	const [en, fr] = [displayTexts(false), displayTexts(true)];
	for (const key of [
		'textSize',
		'textSizeHint',
		'smaller',
		'bigger',
		'resetSize',
		'theme',
		'themeHint'
	] as const)
		expect(fr[key], key).not.toBe(en[key]);
});
