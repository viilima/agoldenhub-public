import { describe, expect, test, vi } from 'vitest';
import { pageRun, type PageWindow } from '../../src/core/page.js';

const fakeWindow = (destroyed: boolean, run: (js: string) => Promise<unknown>) => {
	const executeJavaScript = vi.fn(run);
	const win: PageWindow = { isDestroyed: () => destroyed, webContents: { executeJavaScript } };
	return { win, executeJavaScript };
};

describe('pageRun', () => {
	test('runs the line in the window and gives its answer', async () => {
		const { win } = fakeWindow(false, (js) => Promise.resolve(`ran ${js}`));
		expect(await pageRun(win, 'x()')).toBe('ran x()');
	});
	test('no window, or a closed one: nothing runs', async () => {
		const { win, executeJavaScript } = fakeWindow(true, () => Promise.resolve(1));
		expect(await pageRun(win, 'x()')).toBeUndefined();
		expect(await pageRun(null, 'x()')).toBeUndefined();
		expect(executeJavaScript).not.toHaveBeenCalled();
	});
	test('a line that fails in the page never throws here', async () => {
		const { win } = fakeWindow(false, () => Promise.reject(new Error('page error')));
		await expect(pageRun(win, 'boom()')).resolves.toBeUndefined();
	});
});
