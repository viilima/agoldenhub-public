// The way in to this folder from outside it (@agoldenhub/desktop-kit/actions). What an app does when asked. Imports
// base/, platform/ and core/. Files inside the folder import each other directly; other folders import from here.

export {
	ChecksumError,
	confirmStarted,
	fetchChecked,
	replaceSelf,
	START_WAIT,
	updateScript,
	type Fetched,
	type ReplaceOptions
} from './self-update.js';
export {
	appUpdate,
	type AppUpdate,
	type AppUpdateOptions,
	type UpdateAnswer
} from './app-update.js';
