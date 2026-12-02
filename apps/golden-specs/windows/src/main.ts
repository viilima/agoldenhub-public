// aGoldenSpecs for Windows: one window showing page/index.html, until its main process (apps/golden-specs/desktop)
// takes over. Scaffolded by `turbo gen app`.
import path from 'node:path';
import { app, BrowserWindow, shell } from 'electron';

/** the svelte-app build, copied next to out/ by scripts/copy-page.mjs (in the asar when packaged) */
const PAGE = path.join(app.getAppPath(), 'page', 'index.html');

function createWindow(): void {
	const win = new BrowserWindow({
		width: 1000,
		height: 700,
		title: 'aGoldenSpecs',
		// the page gets no Node and no Electron: anything it needs from the machine goes through a preload
		webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
	});
	// links open in the system browser; the window never leaves its own page
	win.webContents.setWindowOpenHandler(({ url }) => {
		if (/^https?:\/\//.test(url)) void shell.openExternal(url);
		return { action: 'deny' };
	});
	win.webContents.on('will-navigate', (e) => {
		e.preventDefault();
	});
	void win.loadFile(PAGE);
}

// one copy at a time: starting it again brings the first one forward
if (!app.requestSingleInstanceLock()) app.quit();
else {
	app.on('second-instance', () => {
		const win = BrowserWindow.getAllWindows()[0];
		if (!win) return;
		if (win.isMinimized()) win.restore();
		win.focus();
	});
	app.on('window-all-closed', () => {
		app.quit();
	});
	void app.whenReady().then(createWindow);
}
