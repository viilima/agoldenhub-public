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
	githubGet,
	githubHeaders,
	isAsset,
	latestRelease,
	releaseFile,
	retryAfterMs,
	type Fetcher,
	type GhAsset,
	type GhRelease,
	type ReleaseFile
} from './github.js';
export { canEncrypt, vaultGet, vaultSet } from './vault.js';
export { pageRun, type PageWindow } from './page.js';
export { isPageHost, servedFile, servePage } from './serve.js';
