/* aGoldenFinder updating itself from its own GitHub releases (REPO, ASSET): the kit's appUpdate. Error codes the page
 * explains: network, http-<status>, not-portable, no-asset, write. */
import { githubHeaders } from '@agoldenhub/desktop-kit/core';
import { appUpdate, type UpdateAnswer } from '@agoldenhub/desktop-kit/actions';
import { APP_NAME, ASSET, REPO } from '../base/index.js';
import { portableFile } from '../platform/index.js';
import { tellPage } from '../core/index.js';

export type { UpdateAnswer };

const updater = appUpdate({
	name: APP_NAME,
	repo: REPO,
	asset: ASSET,
	portableFile,
	headers: githubHeaders(APP_NAME),
	onPercent: (pct) => {
		void tellPage('updateProgress', pct);
	}
});

export const updateCheck = (current: string): Promise<UpdateAnswer> => updater.check(current);
/** `quit` is called once the update is ready to take over */
export const updateInstall = (quit: () => void): Promise<UpdateAnswer> => updater.install(quit);
