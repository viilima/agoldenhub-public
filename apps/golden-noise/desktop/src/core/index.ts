// The way in to this folder from outside it. The logic with no windows: the sound file, the Claude request, GitHub's
// headers, the page. Imports base/ and platform/ (and the kit's core). Files inside the folder import each other
// directly; other folders import from here.

export { ghHeaders } from './github.js';
export { allowedUrl, headersOf, post, type PostAnswer } from './http.js';
export { pageFile, pageUrl, tellPage } from './page.js';
export * as save from './save.js';
export { vaultGet, vaultSet } from '@agoldenhub/desktop-kit/core';
