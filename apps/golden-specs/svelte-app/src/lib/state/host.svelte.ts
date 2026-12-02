// What the host said about itself (the `info` call): the version, the system, what it can do. Empty in a plain browser.
import { asBoolean, asString, isRecord } from '@agoldenhub/types';

export type Platform = 'windows' | 'linux' | 'android' | 'web';

class HostInfo {
	version = $state('');
	platform = $state<Platform>('web');
	/** "Show it in its folder" and "Open folder" (desktop) */
	canShow = $state(false);
	/** "Share the picture" (Android) */
	canShare = $state(false);

	receive(answer: unknown): void {
		if (!isRecord(answer)) return;
		this.version = asString(answer.version);
		const platform = answer.platform;
		this.platform =
			platform === 'windows' || platform === 'linux' || platform === 'android' ? platform : 'web';
		this.canShow = asBoolean(answer.canShow);
		this.canShare = asBoolean(answer.canShare);
	}
}

export const hostInfo = new HostInfo();
