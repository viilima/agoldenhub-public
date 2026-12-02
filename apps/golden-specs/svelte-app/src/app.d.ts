// What the host (the Electron preload, or the Android WebView) puts on `window`, and what the page puts there for the
// host to call, in one place (docs/host-bridge.md). Everything the host injects is optional: a plain browser has none.
import type { AndroidDanger, AndroidHost, DesktopHost, TrayOpt } from '@agoldenhub/page';

declare global {
	interface Window {
		/** Windows / Linux app: one call to the main process, answering with whatever the call returns */
		HUBW?: DesktopHost;
		/** Android app: the answer comes later, through window.hubDone with the same id */
		HUBA?: AndroidHost;
		/** Windows / Linux app: the tray / window options and the Danger zone */
		trayOpt?: TrayOpt;
		/** Android app: the Danger zone */
		AGDanger?: AndroidDanger;

		/** Android: the answer to call number `id` (HUBA) */
		hubDone?: (id: number, ok: boolean, text: string) => void;
		/** both: how far an update's download is, % */
		updateProgress?: (pct: number) => void;
		/** Android's Back key: false when nothing is left to go back from */
		agBack?: () => boolean;
	}
}

export {};
