// Starting time's up, once, from the overlay the root component renders: the clock and the screen wake lock follow the
// page being hidden and shown, and the alarm sound list is read.
import { alarmSounds } from './alarmSounds.svelte.js';
import { keepAwake } from './awake.svelte.js';
import { clock } from '#lib/state/index.js';

/** returns what stops listening */
export function startTimesUp(): () => void {
	const stopClock = clock.listen();
	const stopAwake = keepAwake.listen();
	void alarmSounds.load();
	return () => {
		stopClock();
		stopAwake();
	};
}
