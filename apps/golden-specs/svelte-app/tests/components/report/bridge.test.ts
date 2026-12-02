import { afterEach, describe, expect, test, vi } from 'vitest';
import { browserReport, readHardware } from '#lib/components/report/bridge.js';
import { parseReport } from '#lib/contract/index.js';
import { pc } from '../../support/reports.js';

afterEach(() => {
	delete window.HUBW;
});

describe('browserReport', () => {
	test('threads, the renderer named in short, and the screen', () => {
		const r = parseReport(
			browserReport({
				threads: 8,
				renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11 vs_5_0 ps_5_0, D3D11)',
				width: 2560,
				height: 1440
			})
		);
		expect(r?.sections.map((s) => s.id)).toEqual(['cpu', 'gpu', 'display']);
		expect(r?.sections[1]?.parts[0]?.name).toBe('NVIDIA GeForce RTX 4070 Direct3D11 vs_5_0 ps_5_0');
		expect(r?.sections[2]?.parts[0]?.fields[0]?.[1]).toBe('2560 × 1440');
	});
	test('no renderer: no graphics card; no thread count: ?', () => {
		const r = parseReport(browserReport({ threads: 0, renderer: '', width: 1, height: 1 }));
		expect(r?.sections.map((s) => s.id)).toEqual(['cpu', 'display']);
		expect(r?.sections[0]?.parts[0]?.fields[0]?.[1]).toBe('?');
	});
});

describe('readHardware', () => {
	test('in the app, the host scans; its answer is narrowed', async () => {
		const wire = {
			device: pc.device,
			sections: [
				{
					id: 'cpu',
					title: 'Processor',
					icon: 'cpu',
					items: [{ name: 'Ryzen', lvl: 1, fields: [] }]
				}
			]
		};
		const call = vi.fn(() => Promise.resolve(wire));
		window.HUBW = { call };
		expect((await readHardware())?.sections[0]?.parts[0]?.name).toBe('Ryzen');
		expect(call).toHaveBeenCalledWith('scan', {});
	});
	test('an answer that is no report is null', async () => {
		window.HUBW = { call: () => Promise.resolve({ error: 'x' }) };
		await expect(readHardware()).rejects.toThrow('x');
		window.HUBW = { call: () => Promise.resolve('nothing') };
		expect(await readHardware()).toBeNull();
	});
	test('in a plain browser, the browser describes itself', async () => {
		expect((await readHardware())?.device.kind).toBe('Browser preview');
	});
});
