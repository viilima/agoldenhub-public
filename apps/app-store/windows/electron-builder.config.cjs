/* Build time only: electron-builder settings for the Windows portable .exe (npm run dist). The shared part is in
 * @agoldenhub/desktop (packages/desktop/electron-builder.base.cjs); packages/desktop/docs/packaging.md explains both. */
'use strict';
const { base, pageFile } = require('@agoldenhub/desktop/electron-builder');

/** @type {import('electron-builder').Configuration} */
module.exports = {
	...base,
	// writes resources/app-files.json, the list the Danger zone's Uninstall deletes from
	afterPack: './ag-afterpack.cjs',
	win: {
		target: [{ target: 'portable', arch: ['x64'] }],
		icon: pageFile('icon.ico')
	},
	portable: {
		artifactName: 'aGoldenHub.exe',
		unpackDirName: 'aGoldenHub'
	},
	// the helper program (npm run helper); skipped when it wasn't built
	extraResources: [{ from: 'native', to: 'native', filter: ['aghelper.exe'] }]
};
