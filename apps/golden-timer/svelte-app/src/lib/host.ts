// Every window.* function the timer's hosts call, in one place. Nothing else in the page puts a name on window.
import { onCallDone } from '#lib/bridge.js';
import { textSize } from '#lib/state/index.js';

/** Once, before the first render (App.svelte). Returns what stops the listeners it started. */
export function installHostApi(): () => void {
	// Android: the answer to a call
	window.hubDone = onCallDone;
	// the saved text size, Ctrl + / - / 0 and the desktop app's window.agTextSize
	return textSize.start();
}
