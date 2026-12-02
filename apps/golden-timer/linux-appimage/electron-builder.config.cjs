/* Build time only: electron-builder settings for aGoldenTimer's AppImage. desktopBase() is what every desktop app
 * shares (packages/desktop/electron-builder.base.cjs). */
'use strict';
const path = require('path');
const { desktopBase } = require('@agoldenhub/desktop/electron-builder');

/** the app's icon, kept with its main process (../desktop/icons) */
const ICON = path.join(__dirname, '..', 'desktop', 'icons', 'icon.png');

/** @type {import('electron-builder').Configuration} */
module.exports = {
	// identity of the released aGoldenTimer (github.com/SirGoldenTaco/agoldentimer-public): don't change, or updates
	// install beside the old app; productName also names its data folder (~/aGolden/aGoldenTimer)
	...desktopBase({
		appId: 'ca.sirgoldentaco.agoldentimer.public',
		productName: 'aGoldenTimer',
		name: 'agoldentimer',
		// the svelte-app build (scripts/copy-page.mjs), with _app/version.json: SvelteKit reads it whenever the window
		// gets the focus, and logs an error when it is missing; icon.ico is only for electron-builder
		files: ['page/**', '!node_modules/@agoldenhub/golden-timer-desktop/icons/icon.ico']
	}),
	linux: {
		target: [{ target: 'AppImage', arch: ['x64'] }],
		icon: ICON,
		category: 'Utility',
		artifactName: 'aGoldenTimer.AppImage',
		syncDesktopName: true
	}
};
