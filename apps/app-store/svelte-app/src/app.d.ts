// What the host (the Electron preload and shell, or the Android WebView) puts on `window`, and what the page puts there
// for the host to call, in one place (trayOpt and AGDanger: @agoldenhub/page-parts declares them). Everything the host injects is optional: a plain browser has none of it.
import type { AndroidHost, DesktopHost } from '@agoldenhub/page';
import type { InstallResult } from '#lib/contract/index.js';

declare global {
	interface Window {
		/** Windows / Linux app (packages/desktop/preload.cjs): one call to the main process, answering with whatever the call returns */
		HUBW?: DesktopHost;
		/** Android app (MainActivity.java): the answer comes later, through window.hubDone with the same id */
		HUBA?: AndroidHost;

		/** Android: the answer to call number `id` (HUBA) */
		hubDone?: (id: number, ok: boolean, text: string) => void;
		/** Android: how far an install or uninstall is */
		hubProgress?: (key: string, pct: number, text: string) => void;
		/** Android: versions may have changed */
		hubRefresh?: () => void;
		/** Android's Back key: false when nothing is left to go back from */
		agBack?: () => boolean;
		/** the tray menu's "Update all" */
		updateAll?: () => Promise<void>;
		/** the tray menu's per-app install */
		install?: (key: string, all?: boolean) => Promise<InstallResult>;
	}
}
