// The way in to this folder from outside it. The logic with no windows: the sound file, GitHub's headers, the page (the
// Claude request and the vault are the kit's). Imports base/ and platform/ (and the kit's core). Files inside the folder import each other
// directly; other folders import from here.

export { ghHeaders } from './github.js';
export { pageFile, pageUrl, tellPage } from './page.js';
export * as save from './save.js';
export { headersOf, post, vaultGet, vaultSet } from '@agoldenhub/desktop-kit/core';
