import { describe, expect, test } from 'vitest';
import {
	bestOf,
	fileName,
	fmtMP,
	fmtPx,
	fmtSize,
	mimeOf,
	ratioOf,
	sorted,
	typeOf,
	type Found,
	type SizeUnits
} from '#lib/match/results.js';

const EN: SizeUnits = { b: 'B', kb: 'KB', mb: 'MB', gb: 'GB', mp: 'MP', decimal: '.' };
const FR: SizeUnits = { b: 'o', kb: 'Ko', mb: 'Mo', gb: 'Go', mp: 'Mpx', decimal: ',' };

function found(url: string, over: Partial<Found> = {}): Found {
	return {
		url,
		w: 100,
		h: 100,
		bytes: 1000,
		type: 'jpg',
		kind: 'same',
		d: 0,
		part: 0,
		from: 'test',
		page: '',
		host: 'example.com',
		ratio: 1,
		thumb: '',
		...over
	};
}
const urls = (list: readonly Found[]): string[] => list.map((r) => r.url);

describe('sorted by size', () => {
	test('puts copies of the same picture first, then the biggest, then the heaviest', () => {
		const list = [
			found('crop', { kind: 'part', w: 900, h: 900 }),
			found('small', { w: 50, h: 50 }),
			found('big-light', { kind: 'mirror', w: 400, h: 400, bytes: 10 }),
			found('big-heavy', { w: 400, h: 400, bytes: 20 })
		];
		expect(urls(sorted(list, 'size'))).toEqual(['big-heavy', 'big-light', 'small', 'crop']);
	});

	test('leaves the list it was given alone', () => {
		const list = [found('a', { w: 1 }), found('b', { w: 2 })];
		sorted(list, 'size');
		expect(urls(list)).toEqual(['a', 'b']);
	});
});

describe('sorted by match', () => {
	test('orders by kind, then distance, then size', () => {
		const list = [
			found('part', { kind: 'part' }),
			found('edited', { kind: 'edited' }),
			found('wider', { kind: 'wider' }),
			found('same-far', { d: 9 }),
			found('same-small', { d: 2, w: 10 }),
			found('same-big', { d: 2, w: 20 })
		];
		expect(urls(sorted(list, 'match'))).toEqual([
			'same-big',
			'same-small',
			'same-far',
			'wider',
			'edited',
			'part'
		]);
	});
});

describe('bestOf', () => {
	test('is null when no copy is the same picture', () => {
		expect(bestOf([found('a', { kind: 'wider', w: 900 })])).toBeNull();
	});

	test('picks the biggest copy of the same picture, mirrors included', () => {
		const list = [
			found('a'),
			found('b', { kind: 'mirror', w: 300 }),
			found('c', { kind: 'wider', w: 900 })
		];
		expect(bestOf(list)?.url).toBe('b');
	});

	test('picks the heavier file between two of the same size', () => {
		expect(bestOf([found('a', { bytes: 1 }), found('b', { bytes: 2 })])?.url).toBe('b');
	});

	test('passes over a blown-up biggest copy for a real one at least 0.6 of its width', () => {
		const list = [found('soft', { w: 1000, soft: true }), found('real', { w: 600 })];
		expect(bestOf(list)?.url).toBe('real');
	});

	test('keeps a blown-up biggest copy when the real ones are much smaller', () => {
		const list = [found('soft', { w: 1000, soft: true }), found('real', { w: 599 })];
		expect(bestOf(list)?.url).toBe('soft');
	});

	test('keeps a blown-up copy when every copy is blown up', () => {
		const list = [found('soft', { w: 1000, soft: true }), found('soft2', { w: 900, soft: true })];
		expect(bestOf(list)?.url).toBe('soft');
	});
});

describe('fileName', () => {
	test('names a copy by its size and host', () => {
		expect(fileName({ w: 1920, h: 1080, host: 'i.redd.it', type: 'png' })).toBe(
			'finder-1920x1080-i.redd.it.png'
		);
	});

	test('falls back to jpg and web when type and host are unknown', () => {
		expect(fileName({ w: 1, h: 2, host: '', type: '' })).toBe('finder-1x2-web.jpg');
	});

	test('keeps only safe characters, and short', () => {
		expect(fileName({ w: 1, h: 2, host: 'a_b/c:d', type: 'svg+xml' })).toBe(
			'finder-1x2-abcd.svgxm'
		);
	});

	test('falls back to jpg when nothing of the type is safe', () => {
		expect(fileName({ w: 1, h: 2, host: 'x', type: '+++' })).toBe('finder-1x2-x.jpg');
	});
});

describe('typeOf', () => {
	test('reads the MIME type, jpeg as jpg', () => {
		expect([typeOf('image/jpeg', ''), typeOf('image/webp', '')]).toEqual(['jpg', 'webp']);
	});

	test('falls back to the address extension', () => {
		expect(typeOf('', 'https://a.com/x.png?w=1')).toBe('png');
	});

	test('is empty when neither says', () => {
		expect(typeOf('', 'https://a.com/x')).toBe('');
	});
});

describe('mimeOf', () => {
	test('saves jpg and unknown types as JPEG', () => {
		expect([mimeOf('jpg'), mimeOf(''), mimeOf('png')]).toEqual([
			'image/jpeg',
			'image/jpeg',
			'image/png'
		]);
	});
});

describe('ratioOf', () => {
	test('is how many times wider and taller a copy is', () => {
		expect(ratioOf(200, 200, 100, 100)).toBe(2);
	});
});

describe('formatting', () => {
	test('fmtPx shows width by height', () => {
		expect(fmtPx(1920, 1080)).toBe('1920 × 1080');
	});

	test('fmtMP shows fewer decimals as megapixels grow', () => {
		expect([fmtMP(640, 480, EN), fmtMP(1920, 1080, EN), fmtMP(6000, 4000, EN)]).toEqual([
			'0.31 MP',
			'2.1 MP',
			'24 MP'
		]);
	});

	test('fmtMP writes French with a comma', () => {
		expect(fmtMP(1920, 1080, FR)).toBe('2,1 Mpx');
	});

	test('fmtSize steps through bytes, kilobytes, megabytes and gigabytes', () => {
		expect([0, 1023, 1024, 1536000, 104857600, 1073741824].map((n) => fmtSize(n, EN))).toEqual([
			'0 B',
			'1023 B',
			'1 KB',
			'1.5 MB',
			'100 MB',
			'1.00 GB'
		]);
	});

	test('fmtSize treats a missing size as 0', () => {
		expect(fmtSize(Number.NaN, EN)).toBe('0 B');
	});

	test('fmtSize writes French units with a comma', () => {
		expect(fmtSize(1572864, FR)).toBe('1,5 Mo');
	});
});
