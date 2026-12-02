import { expect, test } from 'vitest';
import { trayTexts } from '../src/trayTexts.js';

test('English and French have every row, each with its own words', () => {
	const [en, fr] = [trayTexts(false), trayTexts(true)];
	for (const key of ['min', 'close', 'ask', 'start'] as const) {
		expect(en[key].title).not.toBe('');
		expect(fr[key].title).not.toBe(en[key].title);
		expect(fr[key].hint).not.toBe(en[key].hint);
	}
	expect(fr.open).toBe('Ouvrir');
});
