// "Show the aGoldenHub bar at the bottom of the app" (Settings → aGoldenHub), off until turned on, under the key every
// released aGolden app keeps it in.
import { read, write } from './storage.js';

export const HUB_BAR_KEY = 'ag-hubbar';

class HubBar {
	shown = $state(read(HUB_BAR_KEY) === '1');

	set(on: boolean): void {
		this.shown = on;
		write(HUB_BAR_KEY, on ? '1' : '0');
	}
}

export const hubBar = new HubBar();
