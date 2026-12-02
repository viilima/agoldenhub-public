import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { pc } from '../../support/reports.js';

const wire = {
	device: pc.device,
	sections: [
		{ id: 'cpu', title: 'Processor', icon: 'cpu', items: [{ name: 'Ryzen', lvl: 1, fields: [] }] }
	]
};

beforeEach(() => {
	vi.resetModules();
	vi.useFakeTimers();
});
afterEach(() => {
	vi.useRealTimers();
	delete window.HUBW;
});

const load = async () => ({
	...(await import('#lib/components/report/actions.js')),
	report: (await import('#lib/components/report/report.svelte.js')).report
});

test('a scan fills the report and when it was made', async () => {
	window.HUBW = { call: () => Promise.resolve(wire) };
	const { scan, report } = await load();
	const at = new Date(2026, 0, 2);
	expect((await scan(() => at))?.sections).toHaveLength(1);
	expect(report.at).toBe(at);
	expect(report.status).toEqual({ kind: 'idle' });
});

test('nothing back: tried once more after a moment, then said', async () => {
	const call = vi.fn(() => Promise.resolve(null));
	window.HUBW = { call };
	const { scan, report } = await load();
	const done = scan();
	await vi.advanceTimersByTimeAsync(0);
	expect(report.status).toEqual({ kind: 'again' });
	await vi.advanceTimersByTimeAsync(1500);
	expect(await done).toBeNull();
	expect(call).toHaveBeenCalledTimes(2);
	expect(report.status).toEqual({ kind: 'nothing' });
});

test('the second try can succeed', async () => {
	const call = vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(wire);
	window.HUBW = { call };
	const { scan, report } = await load();
	const done = scan();
	await vi.advanceTimersByTimeAsync(1500);
	expect(await done).not.toBeNull();
	expect(report.report).not.toBeNull();
});

test('a failed call says why; a scan on its way is not started twice', async () => {
	window.HUBW = { call: () => Promise.resolve({ error: 'busy' }) };
	const { scan, report } = await load();
	await scan();
	expect(report.status).toEqual({ kind: 'failed', why: 'busy' });
	report.status = { kind: 'reading' };
	expect(await scan()).toBeNull();
});

test('copyLines puts the lines on the clipboard, false when refused', async () => {
	const { copyLines } = await load();
	const writeText = vi.fn(() => Promise.resolve());
	Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
	expect(await copyLines(['a', 'b'])).toBe(true);
	expect(writeText).toHaveBeenCalledWith('a\nb');
	writeText.mockRejectedValueOnce(new Error('no'));
	expect(await copyLines(['a'])).toBe(false);
});
