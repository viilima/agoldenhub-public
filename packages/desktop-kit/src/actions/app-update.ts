/* An aGolden app updating itself from its own GitHub releases (`repo`): the newest release's file for this system
 * (`asset`), downloaded, checked against the SHA-256 GitHub lists for it, and put in place of the downloaded .exe /
 * AppImage once this copy has quit (fetchChecked and replaceSelf). Error codes a page explains: network,
 * http-<status>, bad-answer (GitHub's answer isn't a release), not-portable (run from source or an unzipped copy),
 * no-asset (the release has no file for this system yet, or GitHub gave no SHA-256), checksum (the download isn't the
 * file GitHub lists), write (the disk). Moved from aGoldenNoise's main process. */
import { compareVersions } from '@agoldenhub/types';
import { errorCode } from '../base/index.js';
import { latestRelease, type ReleaseFile } from '../core/index.js';
import { ChecksumError, fetchChecked, replaceSelf } from './self-update.js';

export type UpdateAnswer =
	| { available: boolean; latest: string; current: string }
	| Record<string, never>
	| { error: string };

export interface AppUpdateOptions {
	/** the app's name: the update script's name, and the start of replaceSelf's own refusals */
	name: string;
	/** where its releases are (owner/name) */
	repo: string;
	/** the file this system downloads from a release */
	asset: string;
	/** the downloaded file itself (what an update replaces), '' when there is none */
	portableFile: () => Promise<string>;
	/** GitHub's headers (`accept` for a download) */
	headers: (accept?: string) => Promise<Record<string, string>>;
	/** how far the download is, % */
	onPercent: (pct: number) => void;
}

export interface AppUpdate {
	/** asks GitHub for the newest release; remembers what it found for `install` */
	check(current: string): Promise<UpdateAnswer>;
	/**
	 * Downloads what the last check found and restarts into it; `quit` is called once it is ready to take over. Called
	 * again while it runs, it answers with the same run.
	 */
	install(quit: () => void): Promise<UpdateAnswer>;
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

const isNotRelease = (e: unknown): boolean =>
	e instanceof Error && e.message === 'GitHub gave an answer that is not a release.';

export function appUpdate(o: AppUpdateOptions): AppUpdate {
	/** what the last check found */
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
		} catch (e) {
			// GitHub reached, but its answer isn't a release (asRelease, or a body that isn't JSON): not the connection
			return { error: e instanceof SyntaxError || isNotRelease(e) ? 'bad-answer' : 'network' };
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
				...(release.size ? { size: release.size } : {}),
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
			// a file that isn't the one GitHub lists: said as such (not "the network"), it is never used
			if (e instanceof ChecksumError) return { error: 'checksum' };
			// replaceSelf's own refusals (a % in the folder's name, the script didn't start) are about where it is
			if (e instanceof Error && e.message.startsWith(o.name)) return { error: 'write' };
			return { error: DISK.has(errorCode(e)) ? 'write' : 'network' };
		}
		quit();
		return {};
	}

	return {
		check,
		install(quit) {
			installing ??= run(quit).finally(() => {
				installing = null;
			});
			return installing;
		}
	};
}
