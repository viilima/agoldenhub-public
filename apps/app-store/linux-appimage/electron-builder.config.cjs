/* Build time only: electron-builder settings for the Linux AppImage (npm run dist:linux). The shared part is in
 * @agoldenhub/desktop (packages/desktop/electron-builder.base.cjs); packages/desktop/docs/packaging.md explains both. */
'use strict';
const { base, pageFile } = require('@agoldenhub/desktop/electron-builder');

/** @type {import('electron-builder').Configuration} */
module.exports = {
	...base,
	linux: {
		target: [{ target: 'AppImage', arch: ['x64'] }],
		icon: pageFile('icon.png'),
		category: 'Utility',
		artifactName: 'aGoldenHub.AppImage',
		syncDesktopName: true
	}
};
