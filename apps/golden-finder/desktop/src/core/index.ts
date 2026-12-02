// The way in to this folder from outside it. The logic with no windows: the page. Imports base/ and platform/ (and
// the kit's core). Files inside the folder import each other directly; other folders import from here.

export { pageFile, pageUrl, tellPage } from './page.js';
