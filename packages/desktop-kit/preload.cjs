// The page's bridge to an aGolden desktop app (window.HUBW over the 'hub' channel, window.trayOpt over 'tray-opt').
// Every app's window loads this same file (PRELOAD in base/). Sandboxed preloads can't be ES modules, so this one file
// stays CommonJS; its types are checked from JSDoc (tsconfig.cjs.json).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('HUBW', {
	/** @param {string} name @param {Record<string, unknown>} [args] @returns {Promise<unknown>} */
	call: (name, args) => ipcRenderer.invoke('hub', name, args)
});
contextBridge.exposeInMainWorld('trayOpt', (/** @type {unknown} */ v) =>
	ipcRenderer.invoke('tray-opt', v)
);
