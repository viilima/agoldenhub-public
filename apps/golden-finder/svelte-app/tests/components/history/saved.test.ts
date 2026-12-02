import { expect, test } from 'vitest';
import { HISTORY_MAX, parseHistory } from '#lib/components/history/saved.js';

const entry = (at: number) => ({
	at,
	thumb: 'data:image/jpeg;base64,AAA',
	w: 400,
	h: 300,
	n: 3,
	best: { url: 'https://i.example.com/a.jpg', w: 1600, h: 1200, host: 'example.com', page: '' }
});

test("the released app's entries are read as they are", () => {
	expect(parseHistory([entry(2), entry(1)])).toEqual([entry(2), entry(1)]);
});

test('not a list, or entries that are no searches: nothing, or those dropped', () => {
	expect(parseHistory('x')).toEqual([]);
	expect(parseHistory([null, { at: 'x' }, { at: -4 }, entry(5)])).toEqual([entry(5)]);
});

test('a best copy that is no web address is no best copy; a thumb that is no picture is none', () => {
	const [e] = parseHistory([{ ...entry(1), thumb: 'javascript:x', best: { url: 'file:///etc' } }]);
	expect([e?.thumb, e?.best]).toEqual(['', null]);
});

test('at most HISTORY_MAX are read', () => {
	expect(parseHistory(Array.from({ length: 40 }, (_, i) => entry(i + 1)))).toHaveLength(
		HISTORY_MAX
	);
});

test('a page that is no web address is dropped (the best copy stays)', () => {
	const [e] = parseHistory([
		{ ...entry(1), best: { ...entry(1).best, page: 'javascript:alert(1)' } }
	]);
	expect(e?.best?.page).toBe('');
});

test('the same search twice (same time) is read once', () => {
	expect(parseHistory([entry(3), entry(3), entry(2)]).map((e) => e.at)).toEqual([3, 2]);
});
