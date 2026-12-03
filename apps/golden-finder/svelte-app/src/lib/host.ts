// Every window.* function the desktop app calls (docs/host-bridge.md), in one place. Nothing else in the page puts a
// name on window.
import { textSize } from '@agoldenhub/page';
import { updater } from '#lib/components/updates/index.js';

/** Once, from App.svelte. Returns what stops what it started. */
export function installHostApi(): () => void {
	// how far an update's download is
	window.updateProgress = (pct) => {
		updater.downloadProgress(pct);
	};
	// the saved text size, Ctrl + / - / 0 and the desktop app's window.agTextSize
	const stopTextSize = textSize.start();
	return () => {
		stopTextSize();
		delete window.updateProgress;
	};
}
