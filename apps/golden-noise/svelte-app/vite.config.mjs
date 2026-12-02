// SvelteKit builds the page that all three shells load from disk: Electron (../windows and ../linux-appimage copy it
// into page/, loadFile) and the Android WebView (../android reads build/ as its assets, file:///android_asset/index.html).
// So: no server, hash routing, and everything inlined into one index.html. Output: build/.
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { defineConfig } from 'vite';

// The MP3 encoder (lamejs, LGPL) stays a file of its own next to index.html, with its licence: the page loads it only
// when an MP3 is made (src/lib/components/file/lame.ts), so it costs nothing at start and remains a separate,
// replaceable library.
// its "require" entry is the browser build (dist/lamejs.iife.js, which defines window.lamejs)
const lameScript = createRequire(import.meta.url).resolve('@breezystack/lamejs');
/** @type {Record<string, string>} */
const LAME_FILES = {
	'lamejs.js': lameScript,
	'lamejs-LICENSE.txt': path.join(path.dirname(lameScript), '..', 'LICENSE')
};

/** @returns {import('vite').Plugin} */
function lamejs() {
	return {
		name: 'golden-noise-lamejs',
		// dev: served from node_modules
		configureServer(server) {
			server.middlewares.use((req, res, next) => {
				const file = LAME_FILES[(req.url ?? '').replace(/^\//, '').split('?')[0] ?? ''];
				if (!file) return next();
				res.setHeader('content-type', file.endsWith('.js') ? 'text/javascript' : 'text/plain');
				res.end(fs.readFileSync(file));
			});
		},
		// build: written next to index.html (the client build only)
		generateBundle() {
			if (this.environment.name !== 'client') return;
			for (const [fileName, from] of Object.entries(LAME_FILES))
				this.emitFile({ type: 'asset', fileName, source: fs.readFileSync(from) });
		}
	};
}

export default defineConfig({
	plugins: [
		lamejs(),
		sveltekit({
			adapter: adapter({ pages: 'build', assets: 'build' }),
			router: { type: 'hash' },
			output: { bundleStrategy: 'inline' }
		})
	],
	// the one-file page has no place for separate assets: every imported image becomes a data: URI in it
	build: { assetsInlineLimit: Number.MAX_SAFE_INTEGER }
});
