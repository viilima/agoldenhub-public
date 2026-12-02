// confirmBox: the native question before anything destructive, with the safe answer preselected.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { BrowserWindow, MessageBoxOptions } from 'electron';

const M = vi.hoisted(() => ({
	box: vi.fn<(...args: unknown[]) => Promise<{ response: number; checkboxChecked: boolean }>>()
}));
vi.mock('electron', () => ({ dialog: { showMessageBox: M.box } }));

const { confirmBox } = await import('../../src/core/confirm.js');
const { state } = await import('../../src/base/index.js');

beforeEach(() => {
	M.box.mockReset().mockResolvedValue({ response: 1, checkboxChecked: false });
});
afterEach(() => {
	state.win = null;
});

test('a warning with the second button (Cancel) preselected, and Escape answering it', async () => {
	expect(await confirmBox({ message: 'Uninstall?', buttons: ['Uninstall', 'Cancel'] })).toEqual({
		response: 1,
		checkboxChecked: false
	});
	expect(M.box).toHaveBeenCalledWith({
		type: 'warning',
		noLink: true,
		defaultId: 1,
		cancelId: 1,
		message: 'Uninstall?',
		buttons: ['Uninstall', 'Cancel']
	} satisfies MessageBoxOptions);
});

test('over the window when there is one (so it cannot hide behind it)', async () => {
	const win = {} as unknown as BrowserWindow;
	state.win = win;
	await confirmBox({ message: 'x' });
	expect(M.box.mock.calls[0]?.[0]).toBe(win);
	expect(M.box.mock.calls[0]?.[1]).toMatchObject({ message: 'x', defaultId: 1 });
});
