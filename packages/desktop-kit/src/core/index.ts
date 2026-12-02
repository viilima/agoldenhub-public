// The way in to this folder from outside it (@agoldenhub/desktop-kit/core). Logic with no windows of its own. Imports
// base/ and platform/. Files inside the folder import each other directly; other folders import from here.

export { download, redirectTarget, type DownloadOptions } from './download.js';
export {
	asRelease,
	failMessage,
	githubHeaders,
	isAsset,
	latestRelease,
	releaseFile,
	type GhAsset,
	type GhRelease,
	type ReleaseFile
} from './github.js';
export { canEncrypt, vaultGet, vaultSet } from './vault.js';
export { pageRun, type PageWindow } from './page.js';
export { allowedUrl, headersOf, HTTP_ALLOWED, post, type PostAnswer } from './http.js';
export { isPageHost, servedFile, servePage } from './serve.js';
