// The way in to this folder from outside it. The logic with no windows: the hardware report, saved files and the save
// folder, GitHub's headers, the page (the Claude request and the vault are the kit's). Imports base/ and platform/ (and
// the kit's core). Files inside the folder import each other directly; other folders import from here.

export { collect } from './collect.js';
export { allowedType, fileInside, MAX_BYTES, samePath, saveInto, SAVE_TYPES } from './files.js';
export { countFiles, moveAll, saveDir } from './savedir.js';
export { ghHeaders } from './github.js';
export { pageFile, pageUrl, tellPage } from './page.js';
export { headersOf, post, vaultGet, vaultSet } from '@agoldenhub/desktop-kit/core';
