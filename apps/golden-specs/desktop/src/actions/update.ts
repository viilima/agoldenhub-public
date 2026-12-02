/* aGoldenSpecs updating itself from its own GitHub releases (REPO, the file ASSET): the kit's updater, with this app's
 * names, its GitHub headers and the page's "Downloading… N %". */
import { updater, type UpdateAnswer } from '@agoldenhub/desktop-kit/actions';
import { APP_NAME, ASSET, REPO } from '../base/index.js';
import { portableFile } from '../platform/index.js';
import { ghHeaders, tellPage } from '../core/index.js';

const self = updater({
	name: APP_NAME,
	repo: REPO,
	asset: ASSET,
	headers: ghHeaders,
	portableFile,
	onPercent: (pct) => {
		void tellPage('updateProgress', pct);
	}
});

export const updateCheck = (current: string): Promise<UpdateAnswer> => self.check(current);
export const updateInstall = (quit: () => void): Promise<UpdateAnswer> => self.install(quit);
