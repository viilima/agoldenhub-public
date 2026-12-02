// aGoldenTimer's preload. Sandboxed preloads can't be ES modules, so this one file stays CommonJS; its types are
// checked from JSDoc (tsconfig.cjs.json). It runs before the page's own scripts.
const { contextBridge, ipcRenderer } = require('electron');

// Linux, once: the timers, log and settings of the version before 1.4 go into the page's storage before the page
// starts (only when the page has nothing of its own yet; the old file is left as it is). src/old-data.ts reads them.
try {
	/** @type {{ from: string, items: Record<string, string> } | null} */
	const old = ipcRenderer.sendSync('timer-old');
	if (old && location.protocol === 'http:') {
		let mine = false;
		for (let i = 0; i < localStorage.length; i++)
			if (/^ff\./.test(localStorage.key(i) ?? '')) {
				mine = true;
				break;
			}
		if (!mine)
			for (const [key, value] of Object.entries(old.items)) {
				try {
					localStorage.setItem(key, value);
				} catch {}
			}
		ipcRenderer.sendSync('timer-old-done', old.from);
	}
} catch {}

// the page's calls to this app (apps/golden-timer/svelte-app/docs/host-bridge.md), and the window/tray options and
// danger zone (the same window.trayOpt as aGoldenHub's)
contextBridge.exposeInMainWorld('HUBW', {
	/** @param {string} name @param {Record<string, unknown>} [args] @returns {Promise<unknown>} */
	call: (name, args) => ipcRenderer.invoke('timer', name, args)
});
contextBridge.exposeInMainWorld('trayOpt', (/** @type {unknown} */ v) =>
	ipcRenderer.invoke('tray-opt', v)
);
