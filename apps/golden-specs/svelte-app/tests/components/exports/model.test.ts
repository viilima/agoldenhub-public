import { describe, expect, test } from 'vitest';
import {
	base64Text,
	dayStamp,
	factLines,
	fileBase,
	folderOf,
	madeWith,
	type Measure,
	pictureLayout,
	reportText,
	sectionsAt,
	summaryName,
	shouldAutoSave,
	summaryLayout,
	summarySections,
	wrap
} from '#lib/components/exports/model.js';
import { fingerprint, minimalLines } from '#lib/components/report/index.js';
import type { IconName, Part, Report, Section } from '#lib/contract/index.js';
import { pc } from '../../support/reports.js';

/** every character 10 wide, whatever the font */
const measure: Measure = (text) => text.length * 10;
const at = new Date(2026, 0, 2, 9, 30);

const part = (name: string, fields: Part['fields'] = [], detail: Part['detail'] = 1): Part => ({
	name,
	vendor: '',
	detail,
	fields
});
const section = (id: string, icon: IconName, parts: Part[] = [part(id)]): Section => ({
	id,
	title: id,
	icon,
	parts
});
const device = (name: string): Report['device'] => ({
	name,
	kind: 'Linux PC',
	os: 'Linux',
	maker: '',
	model: ''
});

describe('file names', () => {
	test('the day is written year-month-day with zeros', () => {
		expect(dayStamp(at)).toBe('2026-01-02');
	});
	test('device, day and level, as released', () => {
		expect(fileBase(pc, at, 2)).toBe('DESK-2026-01-02-detailed');
		expect(fileBase(pc, at, 3)).toBe('DESK-2026-01-02-highly-detailed');
	});
	test('odd characters become dashes, none at the ends; no name is "device"', () => {
		expect(fileBase({ ...pc, device: device(' My PC (Ünï)! ') }, at, 0)).toBe(
			'My-PC-Ünï-2026-01-02-minimal'
		);
		expect(fileBase({ ...pc, device: device('') }, at, 1)).toBe('device-2026-01-02-general');
	});
	test('a long name is cut to 40 characters without a dash left at the cut', () => {
		const long = `${'a'.repeat(39)} ${'b'.repeat(20)}`;
		expect(fileBase({ ...pc, device: device(long) }, at, 1)).toBe(
			`${'a'.repeat(39)}-2026-01-02-general`
		);
	});
	test('the version follows "Made with", none in a plain browser', () => {
		expect(madeWith('1.2.0')).toBe('Made with aGoldenSpecs 1.2.0');
		expect(madeWith('')).toBe('Made with aGoldenSpecs');
	});
});

describe('the text report', () => {
	const o = { scanned: '02/01/2026 09:30', version: '1.2.0' };
	test('Minimal: its lines, a blank one, then Made with, in CRLF', () => {
		expect(reportText(pc, 0, o)).toBe(
			[...minimalLines(pc), '', 'Made with aGoldenSpecs 1.2.0'].join('\r\n')
		);
	});
	const lines = reportText(pc, 1, o).split('\r\n');
	test('a level: the header with the device, the level and when it was scanned', () => {
		expect(lines.slice(0, 5)).toEqual([
			'aGoldenSpecs — DESK',
			'Windows PC · Windows 11 Pro 24H2',
			'General report · scanned 02/01/2026 09:30',
			'='.repeat(64),
			''
		]);
	});
	test('each section in capitals, each field dotted out to its value', () => {
		expect(lines).toContain('PROCESSOR');
		expect(lines).toContain('  Cores / threads . 16 cores · 32 threads');
		expect(lines).not.toContain('L3 cache');
		expect(lines.join('\n')).not.toContain('STORAGE');
	});
	test("a known maker's part links to its page and its website; an unknown one to a search", () => {
		const i = lines.indexOf('AMD Ryzen 9 9950X3D 16-Core Processor');
		expect(lines[i + 2]).toMatch(/^ {2}Official page \(AMD\): https:\/\/duckduckgo\.com\/\?q=/);
		expect(lines[i + 3]).toBe('  AMD website: https://www.amd.com');
		expect(lines).toContain('  Search: https://duckduckgo.com/?q=Desktop%20PC');
	});
	test('it ends with Made with and what the links do', () => {
		expect(lines.slice(-3, -1)).toEqual(['='.repeat(64), 'Made with aGoldenSpecs 1.2.0']);
		expect(lines.at(-1)).toMatch(/^The "Official page" links/);
		expect(lines.every((l) => !l.includes('\n'))).toBe(true);
	});
	test('base64Text keeps every character, the BOM too', () => {
		const b64 = base64Text('\uFEFFé — ✓');
		const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
		expect(bytes.slice(0, 3)).toEqual(new Uint8Array([0xef, 0xbb, 0xbf]));
		expect(new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes)).toBe('\uFEFFé — ✓');
	});
});

describe('wrap', () => {
	test('word by word into lines that fit', () => {
		expect(wrap('aaa bbb ccc', 70, 'f', measure)).toEqual(['aaa bbb', 'ccc']);
	});
	test('a word too wide alone is cut short with …', () => {
		expect(wrap('abcdefghij', 50, 'f', measure)).toEqual(['abcd…']);
	});
	test('nothing gives no lines', () => {
		expect(wrap('', 50, 'f', measure)).toEqual([]);
	});
});

describe('the full picture', () => {
	const l = pictureLayout(pc, 1, measure);
	test('two columns of cards: the first two side by side under the header', () => {
		expect(l.cards.map((c) => c.section.id)).toEqual([
			'system',
			'cpu',
			'gpu',
			'ram',
			'board',
			'display',
			'os'
		]);
		expect(l.cards[0]).toMatchObject({ x: 48, y: 230, width: 740 });
		expect(l.cards[1]).toMatchObject({ x: 812, y: 230 });
	});
	test('each card goes under the column that is shorter so far', () => {
		const bottoms = [230, 230];
		for (const c of l.cards) {
			const i = c.x === 48 ? 0 : 1;
			expect(c.y).toBe(Math.min(...bottoms));
			expect(bottoms[i]).toBe(c.y);
			bottoms[i] = c.y + c.height + 24;
		}
		expect(l.height).toBe(Math.max(...bottoms) + 80);
	});
	test("a card's height: top, the name, its fields, the space after each part", () => {
		// 112 top + 1 name line (38) + 1 field line (32) + 18 + 10
		expect(l.cards[0]?.height).toBe(210);
	});
	test('rows: the name, the maker, each field with its label', () => {
		expect(l.cards[1]?.rows).toEqual([
			{ kind: 'name', lines: ['AMD Ryzen 9 9950X3D 16-Core Processor'] },
			{ kind: 'vendor', text: 'AMD' },
			{ kind: 'field', label: 'Cores / threads', lines: ['16 cores · 32 threads'] },
			{ kind: 'gap' }
		]);
	});
	test('the header: the name and kind · system, a device without a name is "This device"', () => {
		expect(l.title).toBe('DESK');
		expect(l.subtitle).toBe('Windows PC · Windows 11 Pro 24H2');
		expect(l.icon).toBe('system');
		expect(pictureLayout({ ...pc, device: device('') }, 1, measure).title).toBe('This device');
	});
	test('Minimal is one card of its lines', () => {
		const min = sectionsAt(pc, 0);
		expect(min).toHaveLength(1);
		expect(min[0]?.title).toBe('Minimal');
		expect(min[0]?.parts.map((p) => p.name)).toEqual(minimalLines(pc));
	});
	test('the Minimal picture has no maker line under its lines ("CPU: AMD …" is no part)', () => {
		const rows = pictureLayout(pc, 0, measure).cards[0]?.rows ?? [];
		expect(rows.some((r) => r.kind === 'vendor')).toBe(false);
	});
});

describe('summaryName', () => {
	test('the same at every level: no level in it', () => {
		expect(summaryName(pc, new Date(2026, 0, 2))).toBe('DESK-2026-01-02-summary.jpg');
	});
});

describe('the quick summary', () => {
	const many: Report = {
		device: device('BOX'),
		sections: [
			section('net', 'net'),
			section('usb', 'usb'),
			section('board', 'board'),
			section('camera', 'camera'),
			section('battery', 'battery'),
			section('display', 'display'),
			section('storage', 'disk'),
			section('ram', 'ram'),
			section('gpu', 'gpu'),
			section('cpu', 'cpu'),
			section('android', 'android'),
			section('os', 'os'),
			section('system', 'system'),
			section('audio', 'audio', [part('Detailed only', [], 2)])
		]
	};
	test('headline sections first (by id, then by icon), at most ten, General parts only', () => {
		expect(summarySections(many).map((s) => s.id)).toEqual([
			'system',
			'os',
			'android',
			'cpu',
			'gpu',
			'ram',
			'storage',
			'display',
			'battery',
			'camera'
		]);
	});
	test('sections the order leaves out keep the order they came in, after the others', () => {
		const r: Report = {
			device: device('x'),
			sections: [section('usb', 'usb'), section('bt', 'bt'), section('cpu', 'cpu')]
		};
		expect(summarySections(r).map((s) => s.id)).toEqual(['cpu', 'usb', 'bt']);
	});
	test('facts: joined while they fit, at most two lines, long ones left out', () => {
		expect(factLines(['16 cores', '32 threads', 'x'.repeat(35)], 200, 'f', measure)).toEqual([
			'16 cores',
			'32 threads'
		]);
		expect(factLines(['a', 'b', 'c'], 200, 'f', measure)).toEqual(['a  ·  b  ·  c']);
		expect(factLines(['aaaaaaaaaa', 'bbbbbbbbbb', 'cccccccccc'], 100, 'f', measure)).toEqual([
			'aaaaaaaaaa',
			'bbbbbbbbbb'
		]);
	});
	test('tiles two by two; a section with more parts says how many more', () => {
		const l = summaryLayout(pc, measure);
		expect(l.tiles.map((t) => [t.section.id, t.x, t.y])).toEqual([
			['system', 44, 250],
			['os', 550, 250],
			['cpu', 44, 484],
			['gpu', 550, 484],
			['ram', 44, 718],
			['display', 550, 718],
			['board', 44, 952]
		]);
		expect(l.tiles.find((t) => t.section.id === 'gpu')?.more).toBe('+1 more');
		expect(l.tiles.find((t) => t.section.id === 'gpu')?.moreWidth).toBe(92);
		expect(l.tiles[0]?.more).toBe('');
		expect(l.height).toBe(250 + 4 * 214 + 3 * 20 + 74);
	});
	test('a long name is cut to two lines with …, and then one line of facts', () => {
		const word = 'w'.repeat(20);
		const r: Report = {
			device: device('x'),
			sections: [
				section('cpu', 'cpu', [
					part(Array.from({ length: 6 }, () => word).join(' '), [
						['A', 'one', 1],
						['B', 'two'.repeat(20), 1]
					])
				])
			]
		};
		const tile = summaryLayout(r, measure).tiles[0];
		expect(tile?.name).toEqual([`${word} ${word}`, `${word} ${word.slice(0, -2)}…`]);
		expect(tile?.facts).toEqual(['one']);
	});
	test('a device name takes at most two lines', () => {
		const r: Report = { device: device('n'.repeat(80)), sections: [] };
		expect(summaryLayout(r, measure).title.length).toBeLessThanOrEqual(2);
		expect(summaryLayout(r, measure).height).toBe(250 + 74);
	});
});

describe('where the files went, and auto-save', () => {
	test('the folder of a saved path, on Windows and elsewhere; none without one', () => {
		expect(folderOf('C:\\Users\\me\\aGolden\\aGoldenSpecs\\Files\\a.jpg')).toBe(
			'C:\\Users\\me\\aGolden\\aGoldenSpecs\\Files'
		);
		expect(folderOf('/home/me/aGolden/aGoldenSpecs/Files/a.jpg')).toBe(
			'/home/me/aGolden/aGoldenSpecs/Files'
		);
		expect(folderOf('a.jpg')).toBe('');
		expect(folderOf('')).toBe('');
	});
	const facts = { on: true, host: true, savedPrint: 'old' };
	test('saves by itself when the switch is on, in the app, and the hardware changed', () => {
		expect(shouldAutoSave(pc, facts)).toBe(true);
	});
	test.each([
		['the switch is off', { ...facts, on: false }],
		['there is no host', { ...facts, host: false }],
		['the hardware is the one saved', { ...facts, savedPrint: fingerprint(pc) }]
	])('not when %s', (_, f) => {
		expect(shouldAutoSave(pc, f)).toBe(false);
	});
});

describe('fileBase names', () => {
	const at = new Date(2026, 0, 2);
	const named = (name: string): Report => ({ ...pc, device: { ...pc.device, name } });
	test('letters of any language are kept', () => {
		expect(fileBase(named('Zoé PC'), at, 1)).toBe('Zoé-PC-2026-01-02-general');
	});
	test('a name with nothing usable, or none, is "device"', () => {
		expect(fileBase(named('---'), at, 1)).toBe('device-2026-01-02-general');
		expect(fileBase(named(''), at, 1)).toBe('device-2026-01-02-general');
	});
});
