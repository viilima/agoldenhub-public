import { describe, expect, test } from 'vitest';
import {
	deviceIcon,
	deviceLine,
	fingerprint,
	linkable,
	makerOf,
	minimalLines,
	partLink,
	visibleSections
} from '#lib/components/report/model.js';
import type { Part, Report } from '#lib/contract/index.js';
import { pc } from '../../support/reports.js';

const part = (name: string, fields: Part['fields'] = [], vendor = ''): Part => ({
	name,
	vendor,
	detail: 1,
	fields
});
const withSections = (sections: Report['sections'], kind = 'Linux PC'): Report => ({
	device: { name: 'x', kind, os: 'Linux', maker: '', model: '' },
	sections
});

describe('visibleSections', () => {
	test('General shows General parts and fields only; sections left empty are dropped', () => {
		const s = visibleSections(pc, 1);
		expect(s.map((x) => x.id)).not.toContain('storage');
		expect(s.find((x) => x.id === 'cpu')?.parts[0]?.fields.map((f) => f[0])).toEqual([
			'Cores / threads'
		]);
		expect(s.find((x) => x.id === 'ram')?.parts).toHaveLength(1);
	});
	test('Highly detailed shows everything', () => {
		const s = visibleSections(pc, 3);
		expect(s.map((x) => x.id)).toContain('storage');
		expect(s.find((x) => x.id === 'cpu')?.parts[0]?.fields).toHaveLength(3);
	});
});

describe('minimalLines', () => {
	test('a desktop PC in a few lines, as for a chat', () => {
		expect(minimalLines(pc)).toEqual([
			'Windows 11 Pro (build 26300), 5120x1440 @ 240 Hz (32:9 super ultrawide)',
			'CPU: AMD Ryzen 9 9950X3D (16 cores / 32 threads)',
			'GPU: NVIDIA GeForce RTX 5090 32 GB (AMD integrated graphics also present)',
			'RAM: 64 GB Corsair DDR5-6400 (2x32 GB)',
			'Motherboard: MSI MAG X870 Tomahawk WiFi, BIOS 1.A0'
		]);
	});
	test('a phone: its own name first, the Android version, no motherboard', () => {
		const phone: Report = {
			device: {
				name: 'Pixel',
				kind: 'Android phone',
				os: 'Android 15',
				maker: 'Google',
				model: 'Pixel 9'
			},
			sections: [
				{ id: 'system', title: 'S', icon: 'phone', parts: [part('Google Pixel 9')] },
				{
					id: 'os',
					title: 'O',
					icon: 'android',
					parts: [part('Android', [['Android version', '15', 1]])]
				},
				{
					id: 'display',
					title: 'D',
					icon: 'display',
					parts: [part('Screen', [['Resolution', '1080 × 2424', 1]])]
				},
				{ id: 'board', title: 'B', icon: 'board', parts: [part('Tensor G4')] }
			]
		};
		expect(minimalLines(phone)).toEqual(['Google Pixel 9', 'Android 15, 1080x2424']);
	});
	test('ratios: 21:9, plain ones, none when the numbers are odd', () => {
		const screen = (res: string) =>
			minimalLines(
				withSections([
					{
						id: 'display',
						title: 'D',
						icon: 'display',
						parts: [part('M', [['Resolution', res, 1]])]
					}
				])
			)[0];
		expect(screen('3440 × 1440')).toBe('Linux, 3440x1440 (21:9 ultrawide)');
		expect(screen('1920 × 1080')).toBe('Linux, 1920x1080 (16:9)');
		expect(screen('1366 × 768')).toBe('Linux, 1366x768');
	});
	test('memory speed without a type, and nothing to say gives no lines', () => {
		const r = withSections([
			{
				id: 'ram',
				title: 'R',
				icon: 'ram',
				parts: [part('16 GB memory', [['Speed', '3200 MT/s', 1]])]
			}
		]);
		expect(minimalLines(r)).toEqual(['Linux', 'RAM: 16 GB 3200 MT/s']);
		expect(
			minimalLines({ device: { name: '', kind: '', os: '', maker: '', model: '' }, sections: [] })
		).toEqual([]);
	});
});

describe('makers and links', () => {
	test('the vendor wins over the name; unknown makers are null', () => {
		expect(makerOf('Corsair', 'Kingston-like stick')?.name).toBe('Corsair');
		expect(makerOf('', 'GeForce RTX 4070')?.domain).toBe('nvidia.com');
		expect(makerOf('', 'Some Thing')).toBeNull();
	});
	test("a known maker's part lands on its site; company words are left out of the search", () => {
		const l = partLink({ name: 'Micro-Star International Co., Ltd MAG X870', vendor: '' });
		expect(l.maker).toBe('MSI');
		expect(l.home).toBe('https://www.msi.com');
		expect(decodeURIComponent(l.url)).toBe('https://duckduckgo.com/?q=\\MSI MAG X870 site:msi.com');
	});
	test('an unknown part is a plain search', () => {
		expect(partLink({ name: 'Mystery Widget', vendor: '' })).toEqual({
			url: 'https://duckduckgo.com/?q=Mystery%20Widget',
			maker: '',
			home: ''
		});
	});
	test('totals and summaries get no link; the OS only when Windows or Android', () => {
		expect(linkable('storage', { name: 'Drive C:' })).toBe(false);
		expect(linkable('ram', { name: '64 GB DDR5 memory' })).toBe(false);
		expect(linkable('cpu', { name: 'Ryzen 7' })).toBe(true);
		expect(linkable('os', { name: 'Windows 11 Pro' })).toBe(true);
		expect(linkable('os', { name: 'Ubuntu 24.04' })).toBe(false);
	});
});

describe('the device', () => {
	test('fingerprint follows the General parts only', () => {
		const rename = (id: string, name: string): Report => ({
			...pc,
			sections: pc.sections.map((s) =>
				s.id === id ? { ...s, parts: s.parts.map((p) => ({ ...p, name })) } : s
			)
		});
		expect(fingerprint(rename('cpu', 'Ryzen 5'))).not.toBe(fingerprint(pc));
		expect(fingerprint(rename('storage', 'Drive D:'))).toBe(fingerprint(pc));
		expect(fingerprint(pc)).toContain('cpu:AMD Ryzen 9 9950X3D 16-Core Processor');
		expect(fingerprint(pc)).toContain('ram:64 GB DDR5 memory/');
	});
	test('icon and line', () => {
		expect(deviceIcon('Android TV')).toBe('tv');
		expect(deviceIcon('Android phone')).toBe('phone');
		expect(deviceIcon('Windows PC')).toBe('system');
		expect(deviceLine(pc.device)).toBe('Windows PC · Windows 11 Pro 24H2 · MSI MS-7E49');
	});
});
