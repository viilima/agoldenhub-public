// Every window.* function the noise page's hosts call (docs/host-bridge.md), in one place. Nothing else in the page puts
// a name on window.
import { goBack, onBack, textSize } from '@agoldenhub/page';
import { onCallDone } from '#lib/bridge.js';
import { writingProgress } from '#lib/components/file/index.js';
import { downloadProgress } from '#lib/components/updates/index.js';
import { tabs } from '#lib/state/index.js';

/** Once, before the first render (App.svelte). Returns what stops what it started. */
export function installHostApi(): () => void {
	// Android: the answer to a call
	window.hubDone = onCallDone;
	// both: how far the file and an update's download are
	window.saveProgress = writingProgress;
	window.updateProgress = downloadProgress;
	// Android's Back key: Settings goes back to Make; on Make, Android leaves the app
	window.agBack = goBack;
	const stopBack = onBack(() => {
		if (tabs.current === 'make') return false;
		tabs.show('make');
		return true;
	});
	// the saved text size, Ctrl + / - / 0 and the desktop app's window.agTextSize
	const stopTextSize = textSize.start();
	return () => {
		stopBack();
		stopTextSize();
	};
}
