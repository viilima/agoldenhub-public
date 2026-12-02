// What the host (the Electron preload and shell, or the Android WebView) puts on `window`, and what the page puts there
// for the host to call, in one place. Everything the host injects is optional: a plain browser has none of it.
import type { DangerAction } from '#lib/components/danger/bridge.js';
import type { InstallResult } from '#lib/contract/index.js';

declare global {
	interface Window {
		/** Windows / Linux app (packages/desktop/preload.cjs): one call to the main process, answering with whatever the call returns */
		HUBW?: { call(name: string, args: Record<string, unknown>): Promise<unknown> };
		/** Android app (MainActivity.java): the answer comes later, through window.hubDone with the same id */
		HUBA?: { call(name: string, args: string, id: number): void };
		/** Windows / Linux app (packages/desktop/preload.cjs): the tray / window options and the Danger zone, one channel */
		trayOpt?: (value?: Record<string, unknown>) => Promise<unknown>;
		/** Android app (Danger.java): both answer right away, in JSON */
		AGDanger?: { info(): string; run(action: DangerAction): string };
		/** Android app (MainActivity.java): the phone's bars take the page's colors, "theme|css color" */
		agAndroid?: { theme?(colors: string): void };

		/** Android: the answer to call number `id` (HUBA) */
		hubDone?: (id: number, ok: boolean, text: string) => void;
		/** Android: how far an install or uninstall is */
		hubProgress?: (key: string, pct: number, text: string) => void;
		/** Android: versions may have changed */
		hubRefresh?: () => void;
		/** Android's Back key: false when nothing is left to go back from */
		agBack?: () => boolean;
		/** the desktop app takes Ctrl + / - / 0 before the page sees them */
		agTextSize?: {
			bigger(): void;
			smaller(): void;
			reset(): void;
			key(key: string): boolean;
		};
		/** the tray menu's "Update all" */
		updateAll?: () => Promise<void>;
		/** the tray menu's per-app install */
		install?: (key: string, all?: boolean) => Promise<InstallResult>;
	}
}
