import { render, screen, within } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import ReportPanel from '#lib/components/report/ReportPanel.svelte';
import { report } from '#lib/components/report/report.svelte.js';
import { pc } from '../../support/reports.js';

beforeEach(() => {
	report.status = { kind: 'idle' };
});

function shown(level: 0 | 1 | 2 | 3) {
	report.report = pc;
	report.level = level;
	render(ReportPanel);
	return report;
}

test('the device and its line show; a card per section at the level', () => {
	shown(1);
	expect(screen.getByText('DESK')).toBeInTheDocument();
	expect(screen.getByText('Windows PC · Windows 11 Pro 24H2 · MSI MS-7E49')).toBeInTheDocument();
	expect(screen.getByRole('heading', { name: 'Processor' })).toBeInTheDocument();
	expect(screen.queryByRole('heading', { name: 'Storage' })).toBeNull();
	expect(screen.queryByText('L3 cache')).toBeNull();
});

test('a part links to its maker; summaries get none', async () => {
	shown(3);
	const open = vi.spyOn(window, 'open').mockReturnValue(null);
	await userEvent.click(screen.getByRole('button', { name: 'NVIDIA ↗' }));
	expect(open.mock.calls[0]?.[0]).toMatch(/^https:\/\/duckduckgo\.com\/\?q=.*nvidia\.com/);
	const storage = screen.getByRole('heading', { name: 'Storage' }).closest('section');
	expect(storage && within(storage).queryByRole('button')).toBeNull();
});

test('choosing a level shows it and saves it', async () => {
	const report = shown(1);
	await userEvent.click(screen.getByRole('button', { name: 'Highly detailed' }));
	expect(report.level).toBe(3);
	expect(screen.getByText('L3 cache')).toBeInTheDocument();
	expect(localStorage.getItem('agoldenspecs:level')).toBe('3');
});

test('Minimal shows the lines with Copy', () => {
	shown(0);
	expect(screen.getByText(/CPU: AMD Ryzen 9 9950X3D/)).toBeInTheDocument();
	expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument();
});

test('the scan state is announced', async () => {
	const report = shown(1);
	report.status = { kind: 'failed', why: 'busy' };
	expect(await screen.findByRole('status')).toHaveTextContent('The scan failed: busy');
});
