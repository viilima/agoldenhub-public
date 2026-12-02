// What every aGolden desktop app's main process shares: @agoldenhub/electron. The parts without Electron are also
// @agoldenhub/electron/base (base.ts). Importing any file here starts nothing: each function is called by the app.
export * from './base.js';
export * as self from './self.js';
export { clean, file } from './self.js';
export { claim } from './single.js';
export { noSpellcheck, textSizeKeys } from './session.js';
export { guardWindow } from './window.js';
export { homeDir, moveInto, MOVED_NOTE, useHome } from './home.js';
export { isPageHost, servedFile, servePage } from './serve.js';
// the window and tray options (window.trayOpt, IPC channel `tray-opt`), with the danger zone on the same channel
export {
	appName,
	attach as attachTray,
	close as closeToTray,
	extend as extendTrayOpt,
	type Extension,
	okToQuit,
	prepare as prepareTray,
	trayWritten
} from './tray.js';
