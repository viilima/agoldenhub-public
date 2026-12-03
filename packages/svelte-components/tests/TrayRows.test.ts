import { afterEach, beforeEach, expect, test, vi } from 'vitest';

// the switches are shared by every copy of the rows (module state): each test loads a fresh copy
let cleanup = (): void => undefined;

type Answer = Record<string, unknown>;
const host = (options: Answer, dir = '/home/me/aGolden/App') => {
	const calls: unknown[] = [];
	const trayOpt = vi.fn((value?: Record<string, unknown>) => {
		calls.push(value);
		if (value?.__x === 'appdir') return Promise.resolve({ dir });
		if (value) Object.assign(options, value);
		return Promise.resolve({ ...options });
	});
	return { trayOpt, calls };
};

const show = async (props: Record<string, unknown>) => {
	const testing = await import('@testing-library/svelte');
	cleanup = testing.cleanup;
	const { default: TrayRows } = await import('../src/TrayRows.svelte');
	testing.render(TrayRows, props);
	await vi.waitFor(() => {
		expect(testing.screen.queryByText('Ask before quitting')).not.toBeNull();
	});
	return testing.screen;
};

beforeEach(() => {
	vi.resetModules();
});
afterEach(() => {
	cleanup();
});

test('without the desktop app nothing shows', async () => {
	const testing = await import('@testing-library/svelte');
	cleanup = testing.cleanup;
	const { default: TrayRows } = await import('../src/TrayRows.svelte');
	testing.render(TrayRows, { trayOpt: undefined });
	expect(testing.screen.queryByRole('checkbox')).toBeNull();
});

test('the three window switches show what the app keeps; no sign-in row when it has none', async () => {
	const { trayOpt } = host({ min: true, close: false, ask: false });
	const screen = await show({ trayOpt });
	await vi.waitFor(() => {
		expect(screen.getAllByRole('checkbox').map((box) => (box as HTMLInputElement).checked)).toEqual(
			[true, false, false]
		);
	});
	expect(screen.queryByText('Start when I sign in')).toBeNull();
});

test('an app that offers starting at sign-in gets its row, and switching it tells the app', async () => {
	const { trayOpt, calls } = host({ min: false, close: false, ask: false, start: false });
	const onchange = vi.fn();
	const screen = await show({ trayOpt, onchange });
	const { default: userEvent } = await import('@testing-library/user-event');
	await vi.waitFor(() => {
		expect(screen.getAllByRole('checkbox')).toHaveLength(4);
	});
	const boxes = screen.getAllByRole('checkbox');
	await userEvent.click(boxes[3] as HTMLElement);
	expect(calls).toContainEqual({ start: true });
	expect(onchange).toHaveBeenCalledOnce();
});

test('the app’s folder shows with an Open button', async () => {
	const { trayOpt, calls } = host({ min: false, close: false, ask: false });
	const screen = await show({ trayOpt });
	await vi.waitFor(() => {
		expect(screen.getByText('/home/me/aGolden/App')).toBeInTheDocument();
	});
	const { default: userEvent } = await import('@testing-library/user-event');
	await userEvent.click(screen.getByRole('button', { name: 'Open' }));
	expect(calls).toContainEqual({ __x: 'appdir', v: 'open' });
});

test('French words when asked', async () => {
	const { trayTexts } = await import('../src/tray-texts.js');
	const { trayOpt } = host({ min: false, close: false, ask: false });
	const testing = await import('@testing-library/svelte');
	cleanup = testing.cleanup;
	const { default: TrayRows } = await import('../src/TrayRows.svelte');
	testing.render(TrayRows, { trayOpt, texts: trayTexts(true) });
	await vi.waitFor(() => {
		expect(testing.screen.getByText('Demander avant de quitter')).toBeInTheDocument();
	});
	expect(Object.keys(trayTexts(true))).toEqual(Object.keys(trayTexts(false)));
});

test('undoRefused: a change the desktop app could not take is undone; without it the switch stays', async () => {
	for (const undoRefused of [true, false]) {
		vi.resetModules();
		const { trayOpt } = host({ min: true, close: false, ask: false });
		const screen = await show({ trayOpt, undoRefused });
		const { default: userEvent } = await import('@testing-library/user-event');
		const min = (): HTMLInputElement => screen.getAllByRole('checkbox')[0] as HTMLInputElement;
		await vi.waitFor(() => {
			expect(min().checked).toBe(true);
		});
		trayOpt.mockRejectedValueOnce(new Error('tray.json not written'));
		await userEvent.click(min());
		expect(trayOpt).toHaveBeenCalledWith({ min: false });
		await vi.waitFor(() => {
			expect(min().checked).toBe(undoRefused);
		});
		cleanup();
	}
});
