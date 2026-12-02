// What several test files share: real temporary folders, a stand-in for Electron, and a small catalog.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** a new, empty folder under the system's temporary folder */
export const tempDir = (): string => fs.mkdtempSync(path.join(os.tmpdir(), 'aghub-test-'));

/**
 * The parts of Electron the main-process logic touches, with no Electron: app.getPath(name) is <root>/<name>, and
 * net.fetch is offline. Use it from vi.mock('electron', …).
 */
export function electronStub(root: string) {
	const app = {
		getPath: (name: string) => path.join(root, name),
		getAppPath: () => root,
		getVersion: () => '1.8.0',
		getName: () => 'aGoldenHub',
		isPackaged: false
	};
	return {
		app,
		net: { fetch: () => Promise.reject(new TypeError('offline in tests')) },
		dialog: {},
		shell: {},
		BrowserWindow: class {
			destroy(): void {}
		}
	};
}

/** three apps: one on Windows and Linux, one Windows-only, one that updates itself */
export const CATALOG = [
	{
		key: 'timer',
		name: 'aGoldenTimer',
		icon: 't',
		desc: 'Timers',
		repo: 'timer-public',
		win: { exe: 'aGoldenTimer.exe', folder: 'aGoldenTimer', data: 'aGoldenTimer' },
		linux: { file: 'aGoldenTimer.AppImage', data: 'aGoldenTimer', home: 'share' },
		android: { package: 'x.timer', apk: 'timer.apk' }
	},
	{
		key: 'winonly',
		name: 'WinOnly',
		icon: 'w',
		desc: 'Windows only',
		repo: 'winonly-public',
		win: { exe: 'WinOnly.exe', folder: 'WinOnly', data: 'WinOnly' }
	},
	{
		key: 'selfy',
		name: 'Selfy',
		icon: 's',
		desc: 'Updates itself',
		repo: 'selfy-public',
		source: 'self',
		win: { exe: 'Selfy.exe', folder: 'Selfy', data: 'Selfy' },
		linux: { file: 'Selfy.AppImage', data: 'Selfy' }
	}
];

/** writes catalog.json and admin-can.json into `dir` (the page folder the catalog is read from) */
export function writeCatalog(dir: string, catalog: unknown = CATALOG): void {
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(path.join(dir, 'catalog.json'), JSON.stringify(catalog));
	fs.writeFileSync(
		path.join(dir, 'admin-can.json'),
		JSON.stringify({ timer: ['Keep the PC awake', 7], winonly: 'not a list' })
	);
}
