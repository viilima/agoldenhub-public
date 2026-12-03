// The way in to this folder from outside it. The logic with no main window: the page, fetching, the engines' hidden
// windows, saving copies, the clipboard. Imports base/ and platform/ (and the kit's core). Files inside the folder import
// each other directly; other folders import from here.

export { pageFile, pageUrl, tellPage } from './page.js';
export { publicUrl } from './address.js';
export { grab, MAX_BYTES, MAX_TIMEOUT, type GrabAnswer, type GrabOptions } from './web.js';
export {
	DEFAULT_WAIT,
	engineClose,
	engineSearch,
	engineShow,
	MAX_WAIT,
	type SearchAnswer
} from './engines.js';
export { insideDir, saveData, saveUrl, type SaveAnswer } from './files.js';
export { copyText, readClip, type ClipAnswer } from './clip.js';
