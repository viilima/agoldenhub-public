/* Build time only: electron-builder settings for aGoldenNoise's AppImage. desktopBase() is what every desktop app
 * shares (packages/desktop/electron-builder.base.cjs). */
'use strict';
const path = require('path');
const { desktopBase } = require('@agoldenhub/desktop/electron-builder');

/** the app's icons, in its main process's package (apps/golden-noise/desktop/icons) */
const icon = (/** @type {string} */ name) =>
	path.join(
		path.dirname(require.resolve('@agoldenhub/golden-noise-desktop/package.json')),
		'icons',
		name
	);

/** @type {import('electron-builder').Configuration} */
module.exports = {
	...desktopBase({
		// the released app's id: changing it makes a second, empty app
		appId: 'ca.sirgoldentaco.agoldennoise.public',
		productName: 'aGoldenNoise',
		name: 'golden-noise',
		files: [
			// the svelte-app build (scripts/copy-page.mjs): index.html, lamejs.js and its licence; _app/ holds only its
			// version file
			'page/**',
			'!page/_app',
			// the GitHub token CI writes into the app's folder (missing locally is fine)
			'update-config.json',
			// only electron-builder reads the .ico
			'!node_modules/@agoldenhub/golden-noise-desktop/icons/icon.ico'
		]
	}),
	linux: {
		target: [{ target: 'AppImage', arch: ['x64'] }],
		icon: icon('icon.png'),
		category: 'AudioVideo',
		artifactName: 'aGoldenNoise.AppImage',
		syncDesktopName: true
	}
};
