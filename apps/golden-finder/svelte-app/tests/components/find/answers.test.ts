import { afterEach, expect, test } from 'vitest';
import {
	clipOf,
	engineAnswerOf,
	grab,
	grabbedOf,
	savedFileOf
} from '#lib/components/find/answers.js';
import { callsOf, fakeHost } from './fakes.js';

afterEach(() => {
	delete window.HUBW;
});

test('a fetched picture keeps its bytes; anything else is a failed answer', () => {
	const bytes = new Uint8Array([1, 2]);
	const ok = grabbedOf({ ok: true, status: 200, type: 'Image/PNG', url: 'u', bytes });
	expect(ok.ok && [ok.type, [...ok.bytes]]).toEqual(['image/png', [1, 2]]);
	expect([grabbedOf({ ok: true, bytes: 'x' }).ok, grabbedOf(null).ok]).toEqual([false, false]);
	expect(grabbedOf({ ok: false, status: 404 })).toEqual({
		ok: false,
		status: 404,
		type: '',
		url: ''
	});
});

test('grab never rejects: a host error or no host is a failed answer', async () => {
	expect((await grab({ url: 'u', max: 1 })).ok).toBe(false);
	fakeHost({ grab: () => ({ ok: false, error: 'network' }) });
	expect((await grab({ url: 'u', max: 1 })).ok).toBe(false);
});

test('grab sends the referer only when there is one', async () => {
	const call = fakeHost();
	await grab({ url: 'a', max: 1, referer: '' });
	await grab({ url: 'b', max: 1, referer: 'https://p' });
	expect(callsOf(call, 'grab')).toEqual([
		{ url: 'a', max: 1 },
		{ url: 'b', max: 1, referer: 'https://p' }
	]);
});

test("an engine's answer keeps only strings among its addresses", () => {
	expect(engineAnswerOf({ ok: true, urls: ['a', 3], blocked: true, status: 200 })).toEqual({
		ok: true,
		urls: ['a'],
		blocked: true,
		status: 200
	});
	expect(engineAnswerOf('x').ok).toBe(false);
});

test('a saved file; the clipboard keeps only a data: picture', () => {
	expect(savedFileOf({ path: '/a/b.jpg', name: 'b.jpg' })).toEqual({
		path: '/a/b.jpg',
		name: 'b.jpg'
	});
	expect([savedFileOf(null), savedFileOf({ path: '', name: 'x.jpg' })]).toEqual([null, null]);
	expect(clipOf({ image: 'https://e.com/a.png', text: 't' })).toEqual({ image: '', text: 't' });
	expect(clipOf({ image: 'data:image/png;base64,AA' }).image).toBe('data:image/png;base64,AA');
});
