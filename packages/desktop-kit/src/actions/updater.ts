/* An app updating itself from its own GitHub releases (`repo`): the newest release's file for this system (`asset`),
 * downloaded, checked against the SHA-256 GitHub lists for it, and put in place of the downloaded .exe / AppImage once
 * this copy has quit (fetchChecked and replaceSelf). The page's updateCheck / updateInstall calls. Error codes the page
 * explains: network, http-<status>, not-portable (run from source or an unzipped copy), no-asset (the release has no
 * file for this system yet, or GitHub gave no SHA-256), write (the disk). */
import { compareVersions } from '@agoldenhub/types';
import { errorCode } from '../base/index.js';
import { latestRelease, type ReleaseFile } from '../core/index.js';
import { ChecksumError, fetchChecked, replaceSelf } from './self-update.js';

export type UpdateAnswer =
	| { available: boolean; latest: string; current: string }
	| Record<string, never>
	| { error: string };

export interface UpdaterOptions {
	/** the app's name: the update script's and the download's */
	name: string;
	/** where its releases are (owner/name) */
	repo: string;
	/** the file this system downloads from a release */
	asset: string;
	/** the headers for GitHub's API (`accept` for a download) */
	headers: (accept?: string) => Promise<Record<string, string>>;
	/** the downloaded file itself (what an update replaces), '' when there is none */
	portableFile: () => Promise<string>;
	/** how far the download is, % */
	onPercent: (pct: number) => void;
}

/** both are plain functions (no `this`), so an app can hand them on as its call handlers */
export interface Updater {
	check: (current: string) => Promise<UpdateAnswer>;
	/**
	 * Downloads what the last check found and restarts into it; `quit` is called once it is ready to take over. Called
	 * again while it runs, it answers with the same run.
	 */
	install: (quit: () => void) => Promise<UpdateAnswer>;
}

/** a disk's refusal (the update can't be written or put in place), not the network's */
const DISK = new Set([
	'ENOSPC',
	'EACCES',
	'EPERM',
	'EROFS',
	'EISDIR',
	'ENOENT',
	'EBUSY',
	'EFBIG',
	'EIO',
	'EEXIST'
]);

export function updater(o: UpdaterOptions): Updater {
	/** what the last check found (install installs it) */
	let found: ReleaseFile | null = null;
	/** the install on its way: a second install shares it instead of downloading again */
	let installing: Promise<UpdateAnswer> | null = null;

	async function check(current: string): Promise<UpdateAnswer> {
		try {
			const { status, file } = await latestRelease(o.repo, o.asset, await o.headers());
			if (!file) return { error: `http-${status}` };
			found = file;
			return {
				available: !!file.url && compareVersions(file.version, current) > 0,
				latest: file.version,
				current
			};
		} catch {
			return { error: 'network' };
		}
	}

	async function run(quit: () => void): Promise<UpdateAnswer> {
		const self = await o.portableFile();
		if (!self) return { error: 'not-portable' };
		if (!found?.url || !found.sha) return { error: 'no-asset' };
		const release = found;
		try {
			const f = await fetchChecked(release.url, release.sha, {
				name: o.name,
				fileName: o.asset,
				headers: await o.headers('application/octet-stream'),
				onPercent: o.onPercent
			});
			await replaceSelf(f, {
				self,
				name: o.name,
				version: release.version,
				tag: 'update',
				log: () => {},
				logFile: ''
			});
		} catch (e) {
			// a file that isn't the one GitHub lists is a bad download: trying again is the way out, as for the network
			if (e instanceof ChecksumError) return { error: 'network' };
			// replaceSelf's own refusals (a % in the folder's name, the script didn't start) are about where it is
			if (e instanceof Error && e.message.startsWith(o.name)) return { error: 'write' };
			return { error: DISK.has(errorCode(e)) ? 'write' : 'network' };
		}
		quit();
		return {};
	}

	return {
		check,
		install: (quit) => {
			installing ??= run(quit).finally(() => {
				installing = null;
			});
			return installing;
		}
	};
}
