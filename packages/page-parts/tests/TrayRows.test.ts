import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import TrayRows from '../src/TrayRows.svelte';

afterEach(() => {
	Reflect.deleteProperty(window, 'trayOpt');
});

test('a host without trayOpt (Android, a browser) shows none of the rows', () => {
	render(TrayRows);
	expect(screen.queryByRole('checkbox')).toBeNull();
});

test('reads the saved switches and the app’s folder; a switch is saved and the app told', async () => {
	const trayOpt = vi.fn((value?: Record<string, unknown>) =>
		Promise.resolve(
			value?.['__x'] ? { dir: '/apps/x' } : { min: true, close: false, ask: false, ...value }
		)
	);
	window.trayOpt = trayOpt;
	const onchange = vi.fn();
	render(TrayRows, { props: { onchange } });
	await vi.waitFor(() => {
		expect(screen.getByText('/apps/x')).toBeInTheDocument();
	});
	const boxes = screen.getAllByRole('checkbox');
	expect(boxes.map((b) => (b as HTMLInputElement).checked)).toEqual([true, false, false]);
	await userEvent.click(boxes[2] as HTMLElement);
	expect(trayOpt).toHaveBeenCalledWith({ ask: true });
	expect(onchange).toHaveBeenCalledOnce();
});
