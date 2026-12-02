// The way in to this folder from outside it (@agoldenhub/desktop-kit/core). Logic with no windows of its own. Imports
// base/ and platform/. Files inside the folder import each other directly; other folders import from here.

export { download, redirectTarget, type DownloadOptions } from './download.js';
export { asRelease, failMessage, isAsset, type GhAsset, type GhRelease } from './github.js';
export { pageRun, type PageWindow } from './page.js';
