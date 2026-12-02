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

let filesFolder: () => string = () => path.join(homeDir(), 'Files');

/**
 * The files folder: what Save puts the copies in. ~/aGolden/aGoldenFinder/Files until start() hands over Settings →
 * Where files are saved (the kit's filesFolder) with setFilesDir.
 */
export const filesDir = (): string => filesFolder();
export function setFilesDir(dir: () => string): void {
	filesFolder = dir;
}

/** where earlier versions saved by default (released savedir.js): they stay in use while they hold files */
export function olderFilesDirs(): string[] {
	const name = 'aGoldenFinder';
	const docs = app.getPath('documents');
	const win =
		process.platform === 'win32'
			? [
					path.join(`${process.env['SystemDrive'] || 'C:'}\\`, 'aGolden', name, 'Files'),
					path.join(docs, 'aGolden', name, 'Files')
				]
			: [];
	return [path.join(app.getPath('downloads'), name), ...win, path.join(docs, name)];
}
