// What the page knows of its host: what `info` answered, the host's switches as it last said them, the desktop's
// "Pop up on top" (kept by the page, `ff.d.front`) and whether notifications are off. No host calls here: actions.ts
// calls, then writes this.
import { readJson, writeJson } from '@agoldenhub/page';
import { type HostInfo, NO_HOST, offers } from './model.js';
import type { HostCall, HostSwitch } from './presets.js';
import { FRONT_KEY, parseFront } from './saved.js';

class Host {
	/** NO_HOST until the host answered `info` (and always in a plain browser) */
	info = $state.raw<HostInfo>(NO_HOST);
	/** the host's switches, off until it said otherwise */
	switches = $state<Record<HostSwitch, boolean>>({
		keepAwake: false,
		watchdog: false,
		bubble: false,
		vibrateOnly: false
	});
	/** desktop: pop the window up on top while an alarm rings */
	front = $state(parseFront(readJson(FRONT_KEY)));
	/** the host said alarms can't ring while the app is closed */
	notificationsOff = $state(false);

	/** whether the host answers `call` (false in a plain browser) */
	offers(call: HostCall): boolean {
		return offers(this.info, call);
	}

	setInfo(info: HostInfo): void {
		this.info = info;
	}

	setSwitch(name: HostSwitch, on: boolean): void {
		this.switches[name] = on;
	}

	setFront(on: boolean): void {
		this.front = on;
		writeJson(FRONT_KEY, on);
	}

	setNotificationsAllowed(allowed: boolean): void {
		this.notificationsOff = !allowed;
	}
}

export const host = new Host();
