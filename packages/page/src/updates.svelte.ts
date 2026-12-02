// Settings → Updates: the two choices every aGolden app keeps on the device (the same keys in every app).
import { read, write } from './storage.js';

export const INSTALL_NOW_KEY = 'ag-upd-now';
export const CHECK_ON_OPEN_KEY = 'ag-autocheck';

class Updates {
	/** "Install right away when I press Check for updates" */
	installNow = $state(read(INSTALL_NOW_KEY) === '1');
	/** "Check for updates when the app opens" */
	checkOnOpen = $state(read(CHECK_ON_OPEN_KEY) === '1');

	setInstallNow(on: boolean): void {
		this.installNow = on;
		write(INSTALL_NOW_KEY, on ? '1' : '0');
	}

	setCheckOnOpen(on: boolean): void {
		this.checkOnOpen = on;
		write(CHECK_ON_OPEN_KEY, on ? '1' : '0');
	}
}

export const updates = new Updates();
