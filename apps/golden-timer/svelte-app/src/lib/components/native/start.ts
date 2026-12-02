// Starting the native feature, once, from App.svelte (after the timers restored).
import { on } from 'svelte/events';
import { loadHost, refreshHost, takeDismissOnce } from './actions.js';
import { startSync } from './sync.svelte.js';

/**
 * Asks the host what it is, then takes an alarm dismissed while the app was closed; keeps the host up to date, and
 * reads its switches again each time the page shows. Returns what stops it all.
 */
export function startNative(): () => void {
	const stopSync = startSync();
	let stopped = false;
	void loadHost().then(() => (stopped ? undefined : takeDismissOnce()));
	const stopVisible = on(document, 'visibilitychange', () => {
		if (!document.hidden) void refreshHost();
	});
	return () => {
		stopped = true;
		stopSync();
		stopVisible();
	};
}
