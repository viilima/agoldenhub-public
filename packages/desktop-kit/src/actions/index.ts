// The way in to this folder from outside it (@agoldenhub/desktop-kit/actions). What an app does when asked. Imports
// base/, platform/ and core/. Files inside the folder import each other directly; other folders import from here.

export {
	ChecksumError,
	fetchChecked,
	replaceSelf,
	updateScript,
	type Fetched,
	type ReplaceOptions
} from './self-update.js';
export { updater, type UpdateAnswer, type Updater, type UpdaterOptions } from './updater.js';
