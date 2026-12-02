// SvelteKit builds the page that both apps load from disk: Electron (packages/desktop copies it in, loadFile) and the
// Android WebView (file:///android_asset/index.html). So: no server, hash routing, and everything inlined into one
// index.html. Output: build/ (the page plus everything in static/). Packaging is the desktop app's job, not this one's.
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig(({ command }) => {
	// `npm run dev` serves files and Vite's own client from localhost, and reloads through a websocket
	const dev = command === 'serve';
	// what the dev server needs on top: its files and its reload websocket. `const` keeps the literals, which Kit's CSP
	// source type checks (a plain array would widen to string[])
	const devConnect = dev ? /** @type {const} */ (['self', 'ws://localhost:*']) : [];
	return {
		plugins: [
			sveltekit({
				adapter: adapter({ pages: 'build', assets: 'build' }),
				router: { type: 'hash' },
				output: { bundleStrategy: 'inline' },
				// a page loaded from disk never changes under the app: no hourly look for a new version.json
				version: { pollInterval: 0 },
				// a <meta> Content-Security-Policy in index.html, for both hosts (docs/errors-and-csp.md)
				csp: {
					mode: 'hash',
					directives: {
						'default-src': ['none'],
						// Kit adds the sha256 of the one inline script (the whole page)
						'script-src': ['self'],
						// style="…" in templates and app.html; with 'unsafe-inline' here Kit adds no hashes (they would cancel it)
						'style-src': ['self', 'unsafe-inline'],
						// every image is a data: URI in the build; dev serves them as files
						'img-src': ['self', 'data:'],
						// the only place the page itself sends anything (src/lib/claude/api.ts, Android and a plain browser; the desktop
						// app sends it from its main process): the Claude key can go nowhere else
						'connect-src': ['https://api.anthropic.com', ...devConnect],
						'base-uri': ['none'],
						'form-action': ['none'],
						'object-src': ['none']
					}
				}
			})
		],
		// the one-file page has no place for separate assets: every imported image (src/lib/assets) becomes a data: URI in it
		build: { assetsInlineLimit: Number.MAX_SAFE_INTEGER }
	};
});
