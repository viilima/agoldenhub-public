// What the desktop app's preload puts on `window` for TrayRows: one channel for the tray / window options. Each page
// declares it too (its app.d.ts), the same way.
import type { TrayOpt } from '@agoldenhub/page';

declare global {
	interface Window {
		trayOpt?: TrayOpt;
	}
}

export {};
