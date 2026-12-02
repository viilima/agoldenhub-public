/* Build time only: electron-builder settings for aGoldenFinder's portable .exe. desktopBase() is what every desktop app
 * shares (packages/desktop/electron-builder.base.cjs). */
'use strict';
const { desktopBase } = require('@agoldenhub/desktop/electron-builder');

/** the app's icons, in its main process's package (apps/golden-finder/desktop/icons) */
const icon = (/** @type {string} */ name) =>
	require.resolve(`@agoldenhub/golden-finder-desktop/icons/${name}`);

/** @type {import('electron-builder').Configuration} */
module.exports = {
	...desktopBase({
		// the released app's id: changing it makes a second, empty app
		appId: 'ca.sirgoldentaco.agoldenfinder.public',
		productName: 'aGoldenFinder',
		name: 'golden-finder',
		files: [
			// the svelte-app build (scripts/copy-page.mjs): index.html; _app/ holds only its
			// version file
			'page/**',
			'!page/_app',
			// the GitHub token CI writes into the app's folder (missing locally is fine)
			'update-config.json',
			// only electron-builder reads the .ico
			'!node_modules/@agoldenhub/golden-finder-desktop/icons/icon.ico'
		]
	}),
	win: { target: [{ target: 'portable', arch: ['x64'] }], icon: icon('icon.ico') },
	portable: { artifactName: 'aGoldenFinder.exe', unpackDirName: 'aGoldenFinder' }
};
