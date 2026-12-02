// The way in to this folder from outside it (@agoldenhub/desktop-kit/shell). The Electron side every app shares.
// Imports every folder below it. Files inside the folder import each other directly; other folders import from here.

export { noSpellcheck, textSizeKeys } from './app.js';
export { wire as wireDanger, type DangerOptions } from './danger.js';
export {
	appName,
	attach,
	close,
	extend,
	okToQuit,
	prepare,
	trayWritten,
	tuck,
	type AttachOptions,
	type StartAtSignIn,
	type Extension
} from './tray.js';
export { trayIcon } from './tray-icon.js';
export { secureWindow, type SecureWindowOptions } from './window.js';
export { filesFolder, type FilesFolder, type FilesFolderOptions } from './files-folder.js';
export { appWindow, type AppWindow, type AppWindowOptions } from './app-window.js';
