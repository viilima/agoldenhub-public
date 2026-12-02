// The way in to this folder from outside it. aGoldenSpecs' names, the state several files share, and the kit's
// helpers (@agoldenhub/desktop-kit/base). No Electron at run time, nothing from this app's other folders.
import path from 'node:path';
import type { BrowserWindow } from 'electron';
import { LNX } from '@agoldenhub/desktop-kit/base';

export {
	argStr,
	countFiles,
	createRouter,
	errorCode,
	errorMessage,
	isRecord,
	isTrustedSender,
	LNX,
	readJsonSync,
	writeFileAtomic
} from '@agoldenhub/desktop-kit/base';
export type { CallArgs, CallTable } from '@agoldenhub/desktop-kit/base';

/** the app's name: window title, questions, the update script's name */
export const APP_NAME = 'aGoldenSpecs';
/** the released app's id (Windows groups its windows and notifications by it): changing it makes another app */
export const APP_ID = 'ca.sirgoldentaco.agoldenspecs.public';
/** where its releases are (owner/name), and the file each system downloads from one */
export const REPO = 'SirGoldenTaco/agoldenspecs-public';
export const ASSET = LNX ? 'aGoldenSpecs.AppImage' : 'aGoldenSpecs.exe';

/** this package's folder (node_modules/@agoldenhub/golden-specs-desktop in the asar when packaged) */
const ROOT = path.resolve(import.meta.dirname, '..', '..');
/** the window and tray icon */
export const ICON = path.join(ROOT, 'icons', 'icon.png');

/** What several files share and change while the app runs (an ES module can't assign to a name it imported); the
 * kit's startApp() keeps `win` up to date and sets `quitting` on the way out. */
export const state: { win: BrowserWindow | null; quitting: boolean } = {
	/** the window, null before it opens */
	win: null,
	/** true once the app is on its way out: the X then stops asking and hiding */
	quitting: false
};
