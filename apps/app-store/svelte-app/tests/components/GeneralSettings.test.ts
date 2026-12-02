// Settings → General: the hub's own rows, then the desktop app's tray rows (svelte-components TrayRows; its own tests are
// in packages/svelte-components/tests/TrayRows.test.ts): here, how the hub wires them.
import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import GeneralSettings from '#lib/components/GeneralSettings.svelte';
import { type FakeHost, fakeDesktopHost } from '../fixtures.js';

let host: FakeHost;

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

beforeEach(() => {
	host = fakeDesktopHost({ status: () => ({}) });
});
afterEach(() => {
	delete window.trayOpt;
	delete window.HUBW;
});

test('no rows without the desktop app', () => {
	render(GeneralSettings);
	expect(screen.queryByRole('checkbox')).toBeNull();
});

test('a failed first read is tried again by the next rows, which show what is saved', async () => {
	const trayOpt = desktop({ min: true, close: false, ask: true });
	trayOpt.mockRejectedValueOnce(new Error('not ready'));
	const first = render(GeneralSettings);
	await expect.poll(() => trayOpt.mock.calls.length).toBe(1);
	expect(toggle('Minimize to the system tray')).not.toBeChecked();
	first.unmount();
	render(GeneralSettings);
	await expect.poll(() => toggle('Minimize to the system tray')).toBeChecked();
	expect(toggle('Close to the system tray')).not.toBeChecked();
	expect(toggle('Ask before quitting')).toBeChecked();
});

test('flipping one saves it, and the status is asked again', async () => {
	const trayOpt = desktop({ min: true, close: false, ask: true });
	render(GeneralSettings);
	await userEvent.click(toggle('Close to the system tray'));
	expect(trayOpt).toHaveBeenCalledWith({ close: true });
	await expect.poll(() => toggle('Close to the system tray')).toBeChecked();
	await expect.poll(() => host.argsOf('status')).toEqual([{ fresh: false }]);
});

test('what the desktop app answers wins over what was flipped', async () => {
	const trayOpt = desktop();
	trayOpt.mockResolvedValueOnce({ min: true, close: true, ask: true }); // it refused to stop asking
	render(GeneralSettings);
	await userEvent.click(toggle('Ask before quitting'));
	expect(trayOpt).toHaveBeenCalledWith({ ask: false });
	await expect.poll(() => toggle('Ask before quitting')).toBeChecked();
});

test('this copy’s folder, with a button that opens it', async () => {
	const trayOpt = desktop();
	render(GeneralSettings);
	expect(screen.getByText('/opt/aGoldenHub')).toBeInTheDocument();
	await userEvent.click(screen.getByRole('button', { name: 'Open' }));
	expect(trayOpt).toHaveBeenCalledWith({ __x: 'appdir', v: 'open' });
});
