// The way in to this folder from outside it. One file per operating-system concern. Imports only base/ (and the
// kit's platform layer, @agoldenhub/desktop-kit/platform: this app's own file, one copy at a time, `reg query` parsing,
// the Linux side, starting at sign-in).
// Files inside the folder import each other directly; other folders import from here.

export * as aghelper from './aghelper.js';
export * as linux from './linux.js';
export { stop } from './aghelper.js';
export {
	claim,
	clean,
	file,
	parseRegQuery,
	runEntryExe,
	self,
	startAtSignIn
} from '@agoldenhub/desktop-kit/platform';
