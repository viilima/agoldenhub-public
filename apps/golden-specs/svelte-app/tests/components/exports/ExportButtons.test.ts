import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import ExportButtons from '#lib/components/exports/ExportButtons.svelte';
import { exportsState } from '#lib/components/exports/exports.svelte.js';
import { report } from '#lib/components/report/index.js';
import { pc } from '../../support/reports.js';

vi.mock('#lib/components/exports/draw.js', () => ({
	pictureJpeg: () => 'UElD',
	summaryJpeg: () => 'U1VN'
}));

beforeEach(() => {
	report.report = pc;
	report.at = new Date(2026, 0, 2);
	report.level = 2;
	exportsState.busy = null;
	exportsState.clear();
});
afterEach(() => {
	delete window.HUBW;
});

test('both buttons, usable once there is a report', () => {
	render(ExportButtons);
	expect(screen.getByRole('button', { name: 'Save as JPEG + TXT' })).toBeEnabled();
	expect(screen.getByRole('button', { name: 'Quick summary picture' })).toBeEnabled();
});

test('before the first report, and while saving, they wait', async () => {
	report.report = null;
	render(ExportButtons);
	expect(screen.getByRole('button', { name: 'Save as JPEG + TXT' })).toBeDisabled();
	report.report = pc;
	exportsState.busy = 'report';
	await Promise.resolve();
	expect(screen.getByRole('button', { name: 'Quick summary picture' })).toBeDisabled();
});

test('Save as JPEG + TXT saves both files', async () => {
	const call = vi.fn((_: string, args: Record<string, unknown>) =>
		Promise.resolve({ path: `/f/${String(args.name)}`, name: args.name })
	);
	window.HUBW = { call };
	render(ExportButtons);
	await userEvent.click(screen.getByRole('button', { name: 'Save as JPEG + TXT' }));
	expect(call.mock.calls.map((c) => c[1].name)).toEqual([
		'DESK-2026-01-02-detailed.jpg',
		'DESK-2026-01-02-detailed.txt'
	]);
});
