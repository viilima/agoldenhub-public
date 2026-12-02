// Whether the hub offers an update for an app. The host decides this; the page only reads `updatable`
// (apps/app-store/svelte-app/docs/contract.md#updatable).
import { compareVersions } from '@agoldenhub/types';

/** an app that is installed here, doesn't update itself, and has a newer release on GitHub */
export const needsUpdate = (app: {
	here: boolean;
	installed: boolean;
	selfUpdates: boolean;
	latest: string;
	version: string;
}): boolean =>
	app.here &&
	app.installed &&
	!app.selfUpdates &&
	!!app.latest &&
	!!app.version &&
	compareVersions(app.latest, app.version) > 0;
