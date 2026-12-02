import { describe, expect, test } from 'vitest';
import { desktopWorkspace } from '../../scripts/start.mjs';

describe('desktopWorkspace', () => {
	test("Windows gets the app's windows shell, every other system its AppImage shell", () => {
		expect(desktopWorkspace('app-store', 'win32')).toBe('@agoldenhub/app-store-windows');
		expect(desktopWorkspace('app-store', 'linux')).toBe('@agoldenhub/app-store-linux-appimage');
		expect(desktopWorkspace('golden-notes', 'darwin')).toBe(
			'@agoldenhub/golden-notes-linux-appimage'
		);
	});
	test.each(['', 'App-Store', 'a/b', '--filter=x', 'app-'])('"%s" is refused', (app) => {
		expect(() => desktopWorkspace(app, 'linux')).toThrow(/not an app folder name/);
	});
});
