import { expect, test } from 'vitest';
import { parseAutoSave, parseSavedPrint } from '#lib/components/exports/saved.js';

test('auto-save is on only when the released app saved exactly true', () => {
	expect(parseAutoSave(true)).toBe(true);
	expect(parseAutoSave(false)).toBe(false);
});

test.each([undefined, null, 'true', 1, {}, []])('anything else leaves auto-save off (%j)', (v) => {
	expect(parseAutoSave(v)).toBe(false);
});

test('the saved fingerprint is kept as written', () => {
	expect(parseSavedPrint('cpu:Ryzen/gpu:RTX')).toBe('cpu:Ryzen/gpu:RTX');
});

test.each([undefined, null, 42, true, ['cpu']])('a broken fingerprint is none (%j)', (v) => {
	expect(parseSavedPrint(v)).toBe('');
});
