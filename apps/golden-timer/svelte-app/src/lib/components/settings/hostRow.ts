// A Settings row for one of the host's switches (Android's watchdog, bubble…): it shows what the host says and asks the
// host to change it.
import { host, type HostSwitch, setHostSwitch } from '#lib/components/native/index.js';

export /** a host switch's row props, when the host offers it */
function hostRow(
	name: HostSwitch,
	row: { title: string; hint: string }
): { title: string; hint: string; checked: boolean; onswitch: (on: boolean) => void } {
	return {
		...row,
		checked: host.switches[name],
		onswitch: (on: boolean) => {
			void setHostSwitch(name, on);
		}
	};
}
