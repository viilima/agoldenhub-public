import { describe, expect, test } from 'vitest';
import { cache, clean, ghz, junk, mhz, ram, ramMaker, size, val } from '../../src/core/words.js';

describe('names', () => {
	test.each([
		['Micro-Star International Co., Ltd.', 'MSI'],
		['ASUSTeK COMPUTER INC.', 'ASUS'],
		['Advanced Micro Devices, Inc.', 'AMD'],
		['WDC WD10EZEX', 'WD WD10EZEX'],
		['Kingston Technology Corp', 'Kingston Technology']
	])('%s is shortened to %s', (from, to) => {
		expect(val(from)).toBe(to);
	});
	test('a processor name loses ®, ™ and its "CPU @" tail', () => {
		expect(clean('Intel(R) Core(TM) i7-9700K CPU @ 3.60GHz')).toBe('Intel Core i7-9700K');
	});
	test.each([
		'To be filled by O.E.M.',
		'Default string',
		'System Product Name',
		'System Version',
		'0x0000',
		'N/A',
		'-',
		'',
		'ATA'
	])('placeholder "%s" is junk', (s) => {
		expect(junk(s)).toBe(true);
	});
	test('a real value is not junk', () => {
		expect(junk('TUF Z390-PLUS')).toBe(false);
	});
});

describe('memory makers', () => {
	test.each([
		['80CE000080CE', 'Samsung'],
		['0x9801', 'Kingston'],
		['Corsair', 'Corsair'],
		['Unknown', '']
	])('%s → %s', (code, name) => {
		expect(ramMaker(code)).toBe(name);
	});
});

describe('numbers', () => {
	test('sizes in decimal units', () => {
		expect([size(500107862016), size(1000204886016), size(2e12), size(300e6)]).toEqual([
			'500 GB',
			'1 TB',
			'2 TB',
			'300 MB'
		]);
	});
	test('a cache under 1 MiB is in KB', () => {
		expect([cache(262144), cache(2097152)]).toEqual(['256 KB', '2 MB']);
	});
	test('memory in binary GB, one decimal under 10', () => {
		expect([ram(17179869184), ram(8160000000), ram(0)]).toEqual(['16 GB', '7.6 GB', '']);
	});
	test('clocks', () => {
		expect([mhz(1800), mhz(800), mhz(0), ghz(3.6), ghz(4.25)]).toEqual([
			'1.8 GHz',
			'800 MHz',
			'',
			'3.6 GHz',
			'4.25 GHz'
		]);
	});
});
