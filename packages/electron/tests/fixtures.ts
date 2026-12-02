// What several test files share: a real temporary folder and a stand-in for Electron.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** a new, empty folder under the system's temporary folder */
export const tempDir = (): string => fs.mkdtempSync(path.join(os.tmpdir(), 'agelectron-test-'));

/** The parts of Electron these files touch, with no Electron: app.getPath(name) is <root>/<name>. Use it from vi.mock('electron', …). */
export function electronStub(root: string) {
	const app = {
		getPath: (name: string) => path.join(root, name),
		getAppPath: () => root,
		getName: () => 'aGoldenHub',
		isPackaged: false
	};
	return {
		app,
		dialog: {},
		shell: {},
		BrowserWindow: class {
			destroy(): void {}
		}
	};
}
