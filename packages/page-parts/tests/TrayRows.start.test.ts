import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import TrayRows from '../src/TrayRows.svelte';

// An app that offers starting at sign-in (desktop-kit's startAtSignIn): its answer has a `start` switch. A file of its
// own, since the rows read the desktop app's answer once per page (TrayRows.test.ts: an app without it).

afterEach(() => {
	delete window.trayOpt;
});

test('the sign-in row shows what the app keeps, and switching it tells the app', async () => {
	const options: Record<string, unknown> = { min: false, close: false, ask: false, start: false };
	const trayOpt = vi.fn((value?: Record<string, unknown>): Promise<unknown> => {
		if (value?.__x === 'appdir') return Promise.resolve({ dir: '/opt/aGoldenNoise' });
		if (value) Object.assign(options, value);
		return Promise.resolve({ ...options });
	});
	window.trayOpt = trayOpt;
	const onchange = vi.fn();
	render(TrayRows, { props: { onchange } });
	const title = await screen.findByText('Start when I sign in');
	const row = title.closest<HTMLElement>('.sw');
	if (!row) throw new Error('no sign-in row');
	const box = within(row).getByRole('checkbox');
	expect(box).not.toBeChecked();
	await userEvent.click(box);
	expect(trayOpt).toHaveBeenCalledWith({ start: true });
	await expect.poll(() => box).toBeChecked();
	await expect.poll(() => onchange.mock.calls.length).toBe(1);
});
