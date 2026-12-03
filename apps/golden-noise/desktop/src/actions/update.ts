/* aGoldenNoise updating itself from its own GitHub releases (REPO): the newest release's file for this system (ASSET),
 * downloaded, checked against the SHA-256 GitHub lists for it, and put in place of the downloaded .exe / AppImage once
 * this copy has quit (the kit's fetchChecked and replaceSelf). Error codes the page explains: network, http-<status>,
 * bad-answer (GitHub's answer isn't a release), not-portable (run from source or an unzipped copy), no-asset (the
 * release has no file for this system yet, or GitHub gave no SHA-256), checksum (the download isn't the file GitHub
 * lists), write (the disk). */
import { compareVersions } from '@agoldenhub/types';
import { latestRelease, type ReleaseFile } from '@agoldenhub/desktop-kit/core';
import { ChecksumError, fetchChecked, replaceSelf } from '@agoldenhub/desktop-kit/actions';
import { APP_NAME, ASSET, errorCode, REPO } from '../base/index.js';
import { portableFile } from '../platform/index.js';
import { ghHeaders, tellPage } from '../core/index.js';

export type UpdateAnswer =
	| { available: boolean; latest: string; current: string }
	| Record<string, never>
	| { error: string };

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

/** what the last check found (updateInstall installs it) */
let found: ReleaseFile | null = null;

export async function updateCheck(current: string): Promise<UpdateAnswer> {
	try {
		const { status, file } = await latestRelease(REPO, ASSET, await ghHeaders());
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

/** the install on its way: a second updateInstall shares it instead of downloading again */
let installing: Promise<UpdateAnswer> | null = null;

/**
 * Downloads what the last check found and restarts into it; `quit` is called once it is ready to take over. Called
 * again while it runs, it answers with the same run.
 */
export function updateInstall(quit: () => void): Promise<UpdateAnswer> {
	installing ??= install(quit).finally(() => {
		installing = null;
	});
	return installing;
}

async function install(quit: () => void): Promise<UpdateAnswer> {
	const self = await portableFile();
	if (!self) return { error: 'not-portable' };
	if (!found?.url || !found.sha) return { error: 'no-asset' };
	const release = found;
	try {
		const f = await fetchChecked(release.url, release.sha, {
			name: APP_NAME,
			fileName: ASSET,
			...(release.size ? { size: release.size } : {}),
			headers: await ghHeaders('application/octet-stream'),
			onPercent: (pct) => {
				void tellPage('updateProgress', pct);
			}
		});
		await replaceSelf(f, {
			self,
			name: APP_NAME,
			version: release.version,
			tag: 'update',
			log: () => {},
			logFile: ''
		});
	} catch (e) {
		// a file that isn't the one GitHub lists: said as such (not "the network"), it is never used
		if (e instanceof ChecksumError) return { error: 'checksum' };
		// replaceSelf's own refusals (a % in the folder's name, the script didn't start) are about where it is
		if (e instanceof Error && e.message.startsWith(APP_NAME)) return { error: 'write' };
		return { error: DISK.has(errorCode(e)) ? 'write' : 'network' };
	}
	quit();
	return {};
}
