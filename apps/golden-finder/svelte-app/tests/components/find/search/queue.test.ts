import { expect, test } from 'vitest';
import { Queue } from '#lib/components/find/search/queue.js';

const lim = { imgs: 10, pages: 5, per: 4 };
const view = { active: 0, doneImgs: 0, donePages: 0, lim, pagesOn: true };
const image = (url: string, pri = 5) => ({ url, pri, from: '', page: '' });
const page = (key: string) => ({ url: key, key, from: '' });

test('at most SEEN_MAX addresses are queued', () => {
	const q = new Queue();
	for (let i = 0; i <= 6000; i++) q.addImage(image(`u${i}`));
	expect(q.images).toBe(6000);
});

test('each address is queued once', () => {
	const q = new Queue();
	q.addImage(image('a'));
	q.addImage(image('a', 9));
	expect(q.images).toBe(1);
});

test('a page is queued once, and says whether it was new', () => {
	const q = new Queue();
	expect([q.addPage(page('p')), q.addPage(page('p')), q.pages]).toEqual([true, false, 1]);
});

test('take gives the surest picture, then the oldest page, then nothing', () => {
	const q = new Queue();
	q.addPage(page('p1'));
	q.addPage(page('p2'));
	q.addImage(image('low', 1));
	q.addImage(image('high', 9));
	expect([q.take(view), q.take(view), q.take(view), q.take(view), q.take(view)]).toEqual([
		{ image: image('high', 9) },
		{ image: image('low', 1) },
		{ page: page('p1') },
		{ page: page('p2') },
		null
	]);
});

test('a copy is new once per key', () => {
	const q = new Queue();
	expect([q.isNewCopy('10x10:5'), q.isNewCopy('10x10:5')]).toEqual([true, false]);
});
