// The way in to this folder from outside it. Operating-system concerns, all of them the kit's
// (@agoldenhub/desktop-kit/platform): one copy at a time, this app's own file, its own folder, start at sign-in.
import path from 'node:path';
import { app } from 'electron';
import { homeDir, self } from '@agoldenhub/desktop-kit/platform';
import { LNX } from '../base/index.js';

export {
	claim,
	clean,
	homeDir,
	setupHome,
	startAtSignIn,
	startsAtSignIn
} from '@agoldenhub/desktop-kit/platform';

/** this app's own file (the portable .exe or the AppImage; a built, unzipped .exe too), '' when run from source */
export const ownFile = async (): Promise<string> =>
	LNX ? self.appimage() : (await self.portable()) || (app.isPackaged ? process.execPath : '');

/** the downloaded file itself (what an update replaces), '' when there is none: never a built, unzipped copy */
export { file as portableFile } from '@agoldenhub/desktop-kit/platform';

/**
 * The files folder: what Save puts the copies in (~/aGolden/aGoldenFinder/Files). Settings → Where files are saved
 * will replace this with the folder the user chose.
 */
export const filesDir = (): string => path.join(homeDir(), 'Files');
