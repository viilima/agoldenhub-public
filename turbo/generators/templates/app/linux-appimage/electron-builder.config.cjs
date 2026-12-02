/* Build time only: electron-builder settings for {{ title }}'s AppImage. desktopBase() is what every desktop app
 * shares (packages/desktop/electron-builder.base.cjs). */
'use strict';
const { desktopBase } = require('@agoldenhub/desktop/electron-builder');

/** @type {import('electron-builder').Configuration} */
module.exports = {
	...desktopBase({
		appId: 'ca.sirgoldentaco.{{flat name}}',
		productName: '{{ title }}',
		name: '{{ name }}',
		// the svelte-app build (scripts/copy-page.mjs); _app/ holds only its version file
		files: ['page/**', '!page/_app']
	}),
	linux: {
		target: [{ target: 'AppImage', arch: ['x64'] }],
		category: 'Utility',
		artifactName: '{{ title }}.AppImage',
		syncDesktopName: true
	}
};
