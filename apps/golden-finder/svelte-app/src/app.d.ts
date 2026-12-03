// What the desktop host (the kit's preload) puts on `window`, and what the page puts there for the host to call, in one
// place (docs/host-bridge.md). Everything the host injects is optional: a plain browser has none.
import type { DesktopHost } from '@agoldenhub/page';

declare global {
	interface Window {
		/** the desktop app: one call to the main process, answering with whatever the call returns */
		HUBW?: DesktopHost;

		/** how far an update's download is, % */
		updateProgress?: (pct: number) => void;
	}
}

export {};
