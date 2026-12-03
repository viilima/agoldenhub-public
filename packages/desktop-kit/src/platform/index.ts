// The way in to this folder from outside it (@agoldenhub/desktop-kit/platform). One file per operating-system concern.
// Imports only base/. Files inside the folder import each other directly; other folders import from here.

export * as linux from './linux.js';
export type { MenuEntry } from './linux.js';
export * as self from './self.js';
export { clean, file, ownFile } from './self.js';
export { parseRegQuery, runEntryExe } from './registry.js';
export {
	homeBase,
	homeDir,
	homeName,
	moveInto,
	setupHome,
	type HomeOptions,
	type MoveOptions
} from './home.js';
export { claim } from './single.js';
export { box, type BoxAnswer, type BoxFrom, type BoxOptions, type Theme } from './popup.js';
export { HIDDEN_ARGS, startAtSignIn, startsAtSignIn } from './startup.js';
