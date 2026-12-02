/* Build time only: electron-builder settings for aGoldenNoise's portable .exe. desktopBase() is what every desktop app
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
	win: { target: [{ target: 'portable', arch: ['x64'] }] },
	portable: { artifactName: 'aGoldenNoise.exe', unpackDirName: 'aGoldenNoise' }
};
