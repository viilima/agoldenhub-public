// The Danger zone's host half is @agoldenhub/page's (src/danger.ts: findDangerBridge, its answers narrowed); this file
// only declares the two names the hosts put on `window` for it, with that package's types.
import type { AndroidDanger, TrayOpt } from '@agoldenhub/page';

export {
	type DangerAction,
	type DangerBridge,
	type DangerInfo,
	findDangerBridge
} from '@agoldenhub/page';

declare global {
	interface Window {
		/** Windows / Linux app (its preload): the tray / window options and the Danger zone, one channel */
		trayOpt?: TrayOpt;
		/** Android app (Danger.java): both answer right away, in JSON */
		AGDanger?: AndroidDanger;
	}
}
