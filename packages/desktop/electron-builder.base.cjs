/* Build time only: the electron-builder settings desktop apps share. Each desktop app (apps/<app>/windows,
 * apps/<app>/linux-appimage) has an electron-builder.config.cjs that spreads one of these and adds its own target.
 * Not used by any app when it runs. How it all fits together: docs/packaging.md. */
'use strict';
const path = require('path');

/** this package's folder: where its page/ (icons included) is */
const DESKTOP = __dirname;

/** the installed electron's exact version: electron-builder can't use the apps' "*" range */
const ELECTRON_VERSION = require('electron/package.json').version;

/** what every desktop app packs */
const FILES = [
	// the app's own folder: its main.ts compiled
	'out/**/*.js',
	// workspace packages that are production dependencies come in under node_modules: only what runs
	'!node_modules/@agoldenhub/*/{src,.turbo,tsconfig.json,tsconfig.cjs.json,eslint.config.js,vitest.config.ts,tests,docs,scripts,README.md,electron-builder.base.cjs}',
	'!node_modules/@agoldenhub/*/**/*.{map,d.ts}'
];

/**
 * What every desktop app shares, given its own names. Apps made by `turbo gen app` use this directly; they list
 * @agoldenhub/desktop as a devDependency, so none of the hub's code goes into their asar.
 * @param {{ appId: string, productName: string, name: string, files?: string[] }} app
 *   name: the plain name of the packaged app. The apps' package names are scoped (@agoldenhub/app-store-windows…),
 *   which electron-builder can't use for the Linux program or snap names. files: patterns added to the shared ones.
 * @returns {import('electron-builder').Configuration}
 */
const desktopBase = ({ appId, productName, name, files = [] }) => ({
	appId,
	// the apps list electron as "*" (the root package.json holds the version), which electron-builder rejects
	electronVersion: ELECTRON_VERSION,
	productName,
	extraMetadata: { name },
	files: [...FILES, ...files],
	directories: { output: 'dist' },
	// electron-builder never uploads; CI does
	publish: null
});

/**
 * aGoldenHub (apps/app-store): the shared settings, plus the GitHub token and this package's page
 * @type {import('electron-builder').Configuration}
 */
const base = desktopBase({
	appId: 'ca.sirgoldentaco.agoldenhub.public',
	productName: 'aGoldenHub',
	// also one of the names platform/self.ts accepts as its own
	name: 'agoldenhub',
	files: [
		// the GitHub token CI writes into the app's folder (missing locally is fine)
		'update-config.json',
		// from this package: out/, preload.cjs, page/ without the icon only electron-builder reads (page/_app/version.json
		// stays: SvelteKit reads it whenever the window gets the focus, and logs an error when it is missing)
		'!node_modules/@agoldenhub/desktop/page/icon.ico'
	]
});

/** a file in this package's page/ (the window and app icons electron-builder needs as files) */
const pageFile = (/** @type {string} */ name) => path.join(DESKTOP, 'page', name);

/**
 * every Windows build's afterPack: writes resources/app-files.json, the list the Danger zone's Uninstall of an unzipped
 * copy deletes from (does nothing on other systems)
 */
const afterPack = path.join(DESKTOP, 'ag-afterpack.cjs');
module.exports = { afterPack, base, desktopBase, pageFile };
