/* Build time only: electron-builder settings for aGoldenTimer's AppImage. desktopBase() is what every desktop app
 * shares (packages/desktop/electron-builder.base.cjs). */
'use strict';
const { desktopBase } = require('@agoldenhub/desktop/electron-builder');

/** @type {import('electron-builder').Configuration} */
module.exports = {
	// identity of the released aGoldenTimer (github.com/SirGoldenTaco/agoldentimer-public): don't change, or updates
	// install beside the old app; productName also names its data folder (~/aGolden/aGoldenTimer)
	...desktopBase({
		appId: 'ca.sirgoldentaco.agoldentimer.public',
		productName: 'aGoldenTimer',
		name: 'agoldentimer',
		// the svelte-app build (scripts/copy-page.mjs); _app/ holds only its version file
		files: ['page/**', '!page/_app']
	}),
	linux: {
		target: [{ target: 'AppImage', arch: ['x64'] }],
		category: 'Utility',
		artifactName: 'aGoldenTimer.AppImage',
		syncDesktopName: true
	}
};
