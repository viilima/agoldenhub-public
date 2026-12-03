import { describe, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	return { root: tempDir() };
});
vi.mock('electron', async () => (await import('../support/fixtures.js')).electronStub(root));

const { wipesFolder } = await import('../../src/actions/uninstall.js');
import type { HereApp } from '../../src/base/index.js';

const timer = {
	key: 'timer',
	name: 'aGoldenTimer',
	win: { exe: 'aGoldenTimer.exe', folder: 'aGoldenTimer' }
} as unknown as HereApp; // only the names wipesFolder reads

const roots = ['/home/me/aGolden'];
describe('wipesFolder', () => {
	test("the app's own folder and file: its other files go with it", () => {
		expect(wipesFolder(timer, '/home/me/aGolden/aGoldenTimer/aGoldenTimer.exe', roots)).toBe(true);
		expect(wipesFolder(timer, '/x/AGOLDENTIMER/agoldentimer.EXE', ['/X'])).toBe(true);
	});
	test('a copy in Downloads (another folder) keeps its folder', () => {
		expect(wipesFolder(timer, '/home/me/Downloads/aGoldenTimer.exe', roots)).toBe(false);
	});
	test('an app-named folder outside the install folders (Downloads) keeps its other files', () => {
		expect(wipesFolder(timer, '/home/me/Downloads/aGoldenTimer/aGoldenTimer.exe', roots)).toBe(
			false
		);
	});
	test('a file located by hand under another name never takes the folder with it', () => {
		expect(wipesFolder(timer, '/x/aGoldenTimer/SomethingElse.exe', ['/x'])).toBe(false);
	});
});
