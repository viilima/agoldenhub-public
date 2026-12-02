// What the desktop app (packages/desktop: shell/start.ts, shell/tray-menu.ts) and the Android app (MainActivity.java) call by name, in one place.
// Nothing else in the page needs a window.* name.
import { onCallDone } from '#lib/bridge.js';
import { install, loadStatus, onProgress, updateAll } from '#lib/components/hub/index.js';
import { tabs, textSize } from '#lib/state/index.js';

const backHandlers: (() => boolean)[] = [];

/**
 * Something that wants the phone's Back key (and the shell's Back) while it is on screen. The newest is asked first;
 * the answer true means it dealt with it. Returns what takes it away again.
 */
export function onBack(handler: () => boolean): () => void {
	backHandlers.push(handler);
	return () => {
		const index = backHandlers.lastIndexOf(handler);
		if (index >= 0) backHandlers.splice(index, 1);
	};
}

/** false: nothing is left to go back from (the phone then leaves the app) */
function goBack(): boolean {
	for (let index = backHandlers.length - 1; index >= 0; index--)
		if (backHandlers[index]?.()) return true;
	return false;
}

/** Before the first render. */
export function installHostApi(): void {
	// Android: results of what the app was asked to do, how far an install is, and "versions may have changed"
	window.hubDone = onCallDone;
	window.hubProgress = onProgress;
	window.hubRefresh = () => {
		void loadStatus();
	};
	// the tray menu (packages/desktop/src/shell/tray-menu.ts pageDo)
	Object.assign(window, { updateAll, install });
	// Android's Back key
	window.agBack = goBack;
	onBack(() => {
		if (tabs.current === 'apps') return false;
		tabs.show('apps');
		return true;
	});
	// the desktop app takes Ctrl + / - / 0 before the page sees them and calls this instead (packages/desktop/src/shell/start.ts)
	window.agTextSize = {
		bigger: () => {
			textSize.bigger();
		},
		smaller: () => {
			textSize.smaller();
		},
		reset: () => {
			textSize.reset();
		},
		key: (key) => textSize.handleShortcut(key)
	};
	textSize.apply();
	textSize.listen();
}
