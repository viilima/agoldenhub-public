/* Build time only: electron-builder settings for aGoldenNoise's AppImage. desktopBase() is what every desktop app
 * shares (packages/desktop/electron-builder.base.cjs). */
'use strict';
const { desktopBase } = require('@agoldenhub/desktop/electron-builder');

/** @type {import('electron-builder').Configuration} */
module.exports = {
	...desktopBase({
		// the released app's id: changing it makes a second, empty app
		appId: 'ca.sirgoldentaco.agoldennoise.public',
		productName: 'aGoldenNoise',
		name: 'golden-noise',
		// the svelte-app build (scripts/copy-page.mjs); _app/ holds only its version file
		files: ['page/**', '!page/_app']
	}),
	linux: {
		target: [{ target: 'AppImage', arch: ['x64'] }],
		category: 'AudioVideo',
		artifactName: 'aGoldenNoise.AppImage',
		syncDesktopName: true
	}
};
