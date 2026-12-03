// The way in to this folder from outside it (@agoldenhub/desktop-kit/core). Logic with no windows of its own. Imports
// base/ and platform/. Files inside the folder import each other directly; other folders import from here.

export {
	ChecksumError,
	download,
	isGitHubHost,
	redirectTarget,
	type DownloadOptions
} from './download.js';
export {
	asRelease,
	failMessage,
	isAsset,
	latestRelease,
	releaseFile,
	retryAfterMs,
	type GhAsset,
	type GhRelease,
	type ReleaseFile
} from './github.js';
export { githubHeaders } from './gh-headers.js';
export { canEncrypt, vaultGet, vaultSet } from './vault.js';
export { pageRun, type PageWindow } from './page.js';
export {
	count,
	freePath,
	isOwnFolder,
	moveAll,
	readChoice,
	SAVEDIR_FILE,
	sameDir,
	startFolder,
	usable,
	within,
	writeChoice,
	type FolderPlaces,
	type Moved
} from './files-folder.js';
