// What the host (the Electron preload, or the Android WebView) puts on `window`, and what the page puts there for the
// host to call, in one place. Everything the host injects is optional, since a plain browser has none of it.
// window.agAndroid (the phone's bars) and window.agTextSize are declared by @agoldenhub/page, which uses them.
import type { AndroidDanger, AndroidHost, DesktopHost, TrayOpt } from '@agoldenhub/page';

declare global {
	interface Window {
		/** Windows / Linux app (the preload): one call to the main process, answering with whatever the call returns */
		HUBW?: DesktopHost;
		/** Android app: the answer comes later, through window.hubDone with the same id */
		HUBA?: AndroidHost;
		/** Android: the answer to call number `id` (HUBA) */
		hubDone?: (id: number, ok: boolean, text: string) => void;
		/** Windows / Linux app (the preload): the tray / window options and the Danger zone, one channel */
		trayOpt?: TrayOpt;
		/** Android app (Danger.java): the Danger zone, answering right away in JSON */
		AGDanger?: AndroidDanger;
		/** Android: a tap on the floating bubble stops the timer `id` ('random' or a timer's id) */
		ffStopFromBubble?: (id: string) => void;
		/** Android: Dismiss on the alarm notification ends what was due up to `upTo` (epoch ms; now when missing); returns how many */
		ffDismissDone?: (upTo?: number) => number;
		/** Android: back from the notification settings, asks `notifications` again */
		ffNotifCheck?: () => void;
	}
}

export {};
