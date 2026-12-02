import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import TrayRows from '../src/TrayRows.svelte';

// The rows keep what the desktop app answered in module state, shared by every copy and read only once (re-importing
// the component would load a second Svelte runtime). So these tests run in order: the first read happens in the
// second test, and the later ones start from what it read.

/** the desktop app's trayOpt, keeping its options like tray.json does */
function desktop(saved = { min: true, close: false, ask: true }, dir = '/opt/aGoldenHub') {
	const options = { ...saved };
	const trayOpt = vi.fn((value?: Record<string, unknown>): Promise<unknown> => {
		if (!value) return Promise.resolve({ ...options });
		if (value.__x === 'appdir') return Promise.resolve({ dir });
		Object.assign(options, value);
		return Promise.resolve({ ...options });
	});
	window.trayOpt = trayOpt;
	return trayOpt;
}

const toggle = (title: string): HTMLElement => {
	const row = screen.getByText(title).closest<HTMLElement>('.sw');
	if (!row) throw new Error(`no row ${title}`);
	return within(row).getByRole('checkbox');
};

afterEach(() => {
	delete window.trayOpt;
});

test('no rows without the desktop app', () => {
	render(TrayRows);
	expect(screen.queryByRole('checkbox')).toBeNull();
});

test('a failed first read is tried again by the next rows, which show what is saved', async () => {
	const trayOpt = desktop({ min: true, close: false, ask: true });
	trayOpt.mockRejectedValueOnce(new Error('not ready'));
	const first = render(TrayRows);
	await expect.poll(() => trayOpt.mock.calls.length).toBe(1);
	expect(toggle('Minimize to the system tray')).not.toBeChecked();
	first.unmount();
	render(TrayRows);
	await expect.poll(() => toggle('Minimize to the system tray')).toBeChecked();
	expect(toggle('Close to the system tray')).not.toBeChecked();
	expect(toggle('Ask before quitting')).toBeChecked();
	// this app offers no starting at sign-in: no row for it
	expect(screen.queryByText('Start when I sign in')).toBeNull();
});

test('flipping one saves it, and the page is told (onchange)', async () => {
	const trayOpt = desktop({ min: true, close: false, ask: true });
	const onchange = vi.fn();
	render(TrayRows, { props: { onchange } });
	await userEvent.click(toggle('Close to the system tray'));
	expect(trayOpt).toHaveBeenCalledWith({ close: true });
	await expect.poll(() => toggle('Close to the system tray')).toBeChecked();
	await expect.poll(() => onchange.mock.calls.length).toBe(1);
});

test('what the desktop app answers wins over what was flipped', async () => {
	const trayOpt = desktop();
	trayOpt.mockResolvedValueOnce({ min: true, close: true, ask: true }); // it refused to stop asking
	render(TrayRows);
	await userEvent.click(toggle('Ask before quitting'));
	expect(trayOpt).toHaveBeenCalledWith({ ask: false });
	await expect.poll(() => toggle('Ask before quitting')).toBeChecked();
});

test('a change the desktop app could not take is undone', async () => {
	const trayOpt = desktop();
	trayOpt.mockRejectedValueOnce(new Error('tray.json not written'));
	render(TrayRows);
	await expect.poll(() => toggle('Minimize to the system tray')).toBeChecked();
	await userEvent.click(toggle('Minimize to the system tray'));
	expect(trayOpt).toHaveBeenCalledWith({ min: false });
	await expect.poll(() => toggle('Minimize to the system tray')).toBeChecked();
});

test('this copy’s folder, with a button that opens it', async () => {
	const trayOpt = desktop();
	render(TrayRows);
	expect(screen.getByText('/opt/aGoldenHub')).toBeInTheDocument();
	await userEvent.click(screen.getByRole('button', { name: 'Open' }));
	expect(trayOpt).toHaveBeenCalledWith({ __x: 'appdir', v: 'open' });
});
