// What several test files share: real temporary folders and a stand-in for Electron.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** a new, empty folder under the system's temporary folder */
export const tempDir = (): string => fs.mkdtempSync(path.join(os.tmpdir(), 'agkit-test-'));

/**
 * The parts of Electron the kit touches, with no Electron: app.getPath(name) is <root>/<name>. Use it from
 * vi.mock('electron', …).
 */
export function electronStub(root: string) {
	const app = {
		getPath: (name: string) => path.join(root, name),
		getAppPath: () => root,
		getVersion: () => '1.0.0',
		getName: () => 'aGoldenX',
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
