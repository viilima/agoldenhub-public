// SvelteKit builds the page the desktop shells load from disk (../windows and ../linux-appimage copy it into page/,
// loadFile). So: no server, hash routing, and everything inlined into one index.html. Output: build/.
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig(({ command }) => {
	// `npm run dev` serves files and Vite's own client from localhost, and reloads through a websocket
	const dev = command === 'serve';
	return {
		plugins: [
			sveltekit({
				adapter: adapter({ pages: 'build', assets: 'build' }),
				router: { type: 'hash' },
				output: { bundleStrategy: 'inline' },
				// a page loaded from disk never changes under the app: no hourly look for a new version.json
				version: { pollInterval: 0 },
				// a <meta> Content-Security-Policy in index.html, the hub's (its docs/errors-and-csp.md), with web pictures
				csp: {
					mode: 'hash',
					directives: {
						'default-src': ['none'],
						// Kit adds the sha256 of the one inline script (the whole page)
						'script-src': ['self'],
						'style-src': ['self', 'unsafe-inline'],
						// the page's own pictures are data: URIs; a dropped file is read through a blob: address; the large
						// view shows a found copy from its own address (sent with no referrer)
						'img-src': ['self', 'data:', 'blob:', 'https:', 'http:'],
						// the page sends nothing to the web itself: the desktop app fetches and searches (docs/host-bridge.md). 'self':
						// SvelteKit reads its own _app/version.json when the window gets the focus
						'connect-src': dev ? ['self', 'ws://localhost:*'] : ['self'],
						'base-uri': ['none'],
						'form-action': ['none'],
						'object-src': ['none']
					}
				}
			})
		],
		// the one-file page has no place for separate assets: every imported image becomes a data: URI in it
		build: { assetsInlineLimit: Number.MAX_SAFE_INTEGER }
	};
});
