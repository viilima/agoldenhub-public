// What the desktop app said about itself (the `info` call): its version. Empty in a plain browser.
import { asString, isRecord } from '@agoldenhub/types';

class HostInfo {
	version = $state('');

	receive(answer: unknown): void {
		if (isRecord(answer)) this.version = asString(answer.version);
	}
}

export const hostInfo = new HostInfo();
