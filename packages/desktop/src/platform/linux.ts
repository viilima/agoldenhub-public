// aGoldenHub on Linux: the kit's Linux side (@agoldenhub/desktop-kit/platform), plus the app-menu entries the hub
// makes for the apps it installs (only while "Add apps to the app menu" is on). Each entry carries an X-aGoldenHub line
// naming its app, so the hub only ever removes entries it made.
import { linux } from '@agoldenhub/desktop-kit/platform';
import type { App } from '../base/index.js';

export const {
	APPS_DIR,
	DATA_HOME,
	autostart,
	autostartRemoveFor,
	end,
	execProgram,
	launch,
	names,
	place,
	restartInto,
	startsFile
} = linux;

/** the line that marks an entry as the hub's */
const MARK = 'X-aGoldenHub';

/** a: the app (name, desc); file: its AppImage; png: its icon. */
export const menuAdd = (a: App, file: string, png: Buffer | null): Promise<boolean> =>
	linux.menuAdd({ name: a.name, comment: a.desc || '', mark: [MARK, a.key] }, file, png);
/** Removes the entry made for this file (only if aGoldenHub made it: it carries the X-aGoldenHub line). */
export const menuRemove = (file: string): Promise<void> => linux.menuRemove(file, MARK);
