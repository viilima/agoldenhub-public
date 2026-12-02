// What the desktop app (packages/desktop: shell/start.ts, shell/tray-menu.ts) and the Android app (MainActivity.java) call by name, in one place.
// Nothing else in the page needs a window.* name.
import { onCallDone } from '#lib/bridge.js';
import { install, loadStatus, onProgress, updateAll } from '#lib/components/hub/index.js';
import { goBack, onBack } from '@agoldenhub/page';
import { tabs, textSize } from '#lib/state/index.js';

// the Back key stack is @agoldenhub/page's; features that want Back import onBack from here
export { onBack };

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
	// the saved text size, Ctrl + / - / 0 and the desktop app's window.agTextSize (@agoldenhub/page)
	textSize.start();
}
