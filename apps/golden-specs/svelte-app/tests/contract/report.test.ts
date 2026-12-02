import { describe, expect, test } from 'vitest';
import { parseReport } from '../../src/lib/contract/index.js';

/** a scan answer as the released collectors send it */
const wire = {
	device: {
		name: 'DESK',
		kind: 'Windows PC',
		os: 'Windows 11 Pro',
		maker: 'MSI',
		model: 'MS-7E12'
	},
	sections: [
		{
			id: 'cpu',
			title: 'Processor',
			icon: 'cpu',
			items: [
				{
					name: 'AMD Ryzen 9 9950X3D',
					vendor: 'AMD',
					lvl: 1,
					fields: [
						['Cores / threads', '16 cores · 32 threads', 1],
						['L3 cache', '128 MB', 2],
						['Instruction sets', 'AVX2', 3]
					]
				}
			]
		}
	]
};

describe('parseReport', () => {
	test('reads the released wire shape: items become parts, lvl becomes detail', () => {
		expect(parseReport(wire)).toEqual({
			device: wire.device,
			sections: [
				{
					id: 'cpu',
					title: 'Processor',
					icon: 'cpu',
					parts: [
						{
							name: 'AMD Ryzen 9 9950X3D',
							vendor: 'AMD',
							detail: 1,
							fields: [
								['Cores / threads', '16 cores · 32 threads', 1],
								['L3 cache', '128 MB', 2],
								['Instruction sets', 'AVX2', 3]
							]
						}
					]
				}
			]
		});
	});

	test('a number value is kept as text; a field without a label or value is dropped', () => {
		const r = parseReport({
			sections: [
				{
					id: 'ram',
					icon: 'ram',
					items: [
						{
							name: '32 GB',
							fields: [['Slots', 4, 2], ['', 'x', 1], ['Empty', '', 1], 'junk', ['Speed', null]]
						}
					]
				}
			]
		});
		expect(r?.sections[0]?.parts[0]?.fields).toEqual([['Slots', '4', 2]]);
	});

	test('unknown levels are General, unknown icons are system, a missing title is the id', () => {
		const r = parseReport({
			sections: [
				{ id: 'x', icon: 'rocket', items: [{ name: 'Thing', lvl: 9, fields: [['a', 'b', 0]] }] }
			]
		});
		expect(r?.sections[0]).toMatchObject({ title: 'x', icon: 'system' });
		expect(r?.sections[0]?.parts[0]).toMatchObject({ detail: 1, fields: [['a', 'b', 1]] });
	});

	test('parts without a name and sections with no parts are left out; a missing device is empty', () => {
		const r = parseReport({
			sections: [
				{ id: 'gpu', icon: 'gpu', items: [{ name: '  ' }, 'x'] },
				{ id: 'os', icon: 'os', items: [{ name: 'Linux' }] },
				null
			]
		});
		expect(r?.sections.map((s) => s.id)).toEqual(['os']);
		expect(r?.device).toEqual({ name: '', kind: '', os: '', maker: '', model: '' });
	});

	test.each([null, 'report', 42, {}, { sections: 'no' }])('%j is no report', (v) => {
		expect(parseReport(v)).toBeNull();
	});
});
