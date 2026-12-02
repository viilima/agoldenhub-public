import { expect, test } from 'vitest';
import type { Report } from '#lib/contract/index.js';
import { explainRequest, reportText } from '#lib/components/explain/model.js';
import { pc } from '../../support/reports.js';

test("the text starts with the device's line", () => {
	const lines = reportText(pc).split('\n');
	expect(lines[0]).toBe('Windows PC · Windows 11 Pro 24H2 · MSI MS-7E49');
});

test('sections, parts and fields show at the Detailed level, not Highly detailed', () => {
	const text = reportText(pc);
	expect(text).toContain('== Processor ==\nAMD Ryzen 9 9950X3D 16-Core Processor');
	expect(text).toContain('  L3 cache: 128 MB');
	expect(text).toContain('  BIOS: AMI 1.A0');
	expect(text).not.toContain('Instruction sets');
	expect(text).not.toContain('== Storage ==');
});

test("a part's maker follows its name only when the name doesn't say it", () => {
	const text = reportText(pc);
	expect(text).toContain('CMH32GX5M2B6400C32 (Corsair)');
	expect(text).toContain('NVIDIA GeForce RTX 5090\n');
});

test('the text is cut at 40000 characters', () => {
	const long: Report = {
		device: pc.device,
		sections: [
			{
				id: 'cpu',
				title: 'Processor',
				icon: 'cpu',
				parts: [{ name: 'x', vendor: '', detail: 1, fields: [['Notes', 'y'.repeat(50000), 1]] }]
			}
		]
	};
	expect(reportText(long)).toHaveLength(40000);
});

test('the request asks Sonnet once with the report in the released question', () => {
	expect(explainRequest('REPORT')).toEqual({
		model: 'claude-sonnet-5-5',
		max_tokens: 1500,
		messages: [
			{
				role: 'user',
				content:
					"Here is a device's spec report:\n\nREPORT\n\nExplain it for its owner in plain words (Markdown, short): 1) what this device is and what it's good at, 2) its weak spots, 3) what to upgrade first if anything (and a rough price in Canadian dollars), 4) anything in the report that looks wrong or worth checking. Keep it under 300 words."
			}
		]
	});
});

test("the computer's name is not sent to Claude", () => {
	const text = reportText({ ...pc, device: { ...pc.device, name: 'DESKTOP-ANNA' } });
	expect(text).not.toContain('DESKTOP-ANNA');
	expect(text.split('\n')[0]).toBe('Windows PC · Windows 11 Pro 24H2 · MSI MS-7E49');
});
