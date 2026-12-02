// pageRun: main → page, one line of JavaScript; it never throws, whatever state the window is in.
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { BrowserWindow } from 'electron';

const { pageRun, refreshPage } = await import('../../src/core/page.js');
const { state } = await import('../../src/base/index.js');

/** a window whose page runs `run` */
const windowWith = (run: (js: string) => Promise<unknown>, destroyed = false) => {
	const executeJavaScript = vi.fn(run);
	state.win = {
		isDestroyed: () => destroyed,
		webContents: { executeJavaScript }
	} as unknown as BrowserWindow;
	return executeJavaScript;
};
afterEach(() => {
	state.win = null;
});

describe('pageRun', () => {
	test("runs the line in the window's page and gives its answer", async () => {
		const run = windowWith(() => Promise.resolve(42));
		expect(await pageRun('1+1')).toBe(42);
		expect(run).toHaveBeenCalledWith('1+1');
	});
	test('before the window opens, or after it is gone, nothing runs', async () => {
		expect(await pageRun('x()')).toBeUndefined();
		const run = windowWith(() => Promise.resolve(1), true);
		expect(await pageRun('x()')).toBeUndefined();
		expect(run).not.toHaveBeenCalled();
	});
	test('an error in the page is swallowed', async () => {
		windowWith(() => Promise.reject(new Error('ReferenceError: hubProgress is not defined')));
		await expect(pageRun('hubProgress()')).resolves.toBeUndefined();
	});
});

test('refreshPage calls window.hubRefresh only if the page has it', async () => {
	const run = windowWith(() => Promise.resolve());
	await refreshPage();
	expect(run).toHaveBeenCalledWith('window.hubRefresh&&window.hubRefresh()');
});
