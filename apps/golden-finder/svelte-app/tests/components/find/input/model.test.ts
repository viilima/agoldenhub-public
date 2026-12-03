import { expect, test } from 'vitest';
import {
	bigEnoughOnPage,
	bigEnoughToLookUp,
	dataUrlBytes,
	inputMeta,
	linkAnswerKind,
	linkIn,
	nameOfUrl,
	pastedLink,
	pictureFileOf
} from '#lib/components/find/input/model.js';
import { UNITS_EN } from '#lib/match/index.js';
import { fakeInput } from '../fakes.js';

const file = (name: string, type: string) => ({ name, type });

test('a picture file by its type; by its name only for drops', () => {
	const files = [
		file('notes.txt', 'text/plain'),
		file('photo.webp', ''),
		file('b.png', 'image/png')
	];
	expect(pictureFileOf(files, false)?.name).toBe('b.png');
	expect(pictureFileOf(files, true)?.name).toBe('photo.webp');
	expect(pictureFileOf([file('a.txt', '')], true)).toBe(null);
});

test('a link at the end of a sentence loses the punctuation', () => {
	expect([
		linkIn('Look at https://e.com/a.jpg.'),
		linkIn('(see https://e.com/b?x=1)!'),
		linkIn('[https://e.com/c],')
	]).toEqual(['https://e.com/a.jpg', 'https://e.com/b?x=1', 'https://e.com/c']);
});

test('the first link in a text; none', () => {
	expect([linkIn('see https://e.com/a.jpg here'), linkIn('nothing')]).toEqual([
		'https://e.com/a.jpg',
		null
	]);
});

test('a pasted text is a link only when it is nothing else', () => {
	expect([pastedLink('  https://e.com/a  '), pastedLink('look: https://e.com/a')]).toEqual([
		'https://e.com/a',
		null
	]);
});

test('a data: picture becomes its bytes and type; anything else is null', () => {
	const r = dataUrlBytes('data:image/png;base64,QUJD');
	expect([r?.type, [...(r?.bytes ?? [])]]).toEqual(['image/png', [65, 66, 67]]);
	expect([
		dataUrlBytes('data:text/plain;base64,QUJD'),
		dataUrlBytes('data:image/png;base64,***')
	]).toEqual([null, null]);
});

test('sizes: 24 px to look up, 200 px for a picture found on a linked page', () => {
	expect([bigEnoughToLookUp(24, 24), bigEnoughToLookUp(23, 500)]).toEqual([true, false]);
	expect([bigEnoughOnPage(200, 200), bigEnoughOnPage(199, 900)]).toEqual([true, false]);
});

test('what a fetched link is: a picture by type or address, a page only for the address given', () => {
	const given = 'https://e.com/post';
	expect([
		linkAnswerKind({ ok: true, type: 'image/png' }, given, given),
		linkAnswerKind({ ok: true, type: 'application/octet-stream' }, 'https://e.com/a.jpg', given),
		linkAnswerKind({ ok: true, type: 'text/html' }, 'https://e.com/a.jpg', given),
		linkAnswerKind({ ok: true, type: 'text/html' }, given, given),
		linkAnswerKind({ ok: false, type: 'image/png' }, given, given)
	]).toEqual(['picture', 'picture', null, 'page', null]);
});

test("a picture's name from its address", () => {
	expect(nameOfUrl('https://e.com/x/photo.jpg?w=2')).toBe('photo.jpg');
});

test('the line under the picture: megapixels, size, then its site or its file name', () => {
	const spec = { w: 2000, h: 1000, scene: 1 };
	expect(inputMeta(fakeInput(spec, { bytes: 2048 }), '', UNITS_EN)).toBe(
		'2.0 MP · 2 KB · mine.jpg'
	);
	expect(
		inputMeta(fakeInput(spec, { url: 'https://e.com/a.jpg', bytes: 0 }), 'e.com', UNITS_EN)
	).toBe('2.0 MP · 0 B · e.com');
});
