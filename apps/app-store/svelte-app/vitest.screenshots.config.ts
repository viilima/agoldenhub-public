import { svelte } from '@sveltejs/vite-plugin-svelte';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

// Screenshot tests: the real screen in a real browser (Vitest browser mode, Playwright), compared with the reference
// images in tests/screenshots/__screenshots__. Named differently from vitest.config.ts so the root Vitest projects
// (`npm run test`) don't pick it up. Run with `npm run test:screenshots`. docs: README.md#screenshot-tests
export default defineConfig({
	plugins: [svelte()],
	test: {
		include: ['tests/screenshots/**/*.shot.ts'],
		setupFiles: ['tests/screenshots/setup.ts'],
		browser: {
			enabled: true,
			headless: true,
			// the same window every time, or the images differ; tall, as the iframe the test runs in cuts off what is below it
			viewport: { width: 420, height: 3200 },
			provider: playwright({
				// the installed Google Chrome: no separate browser download
				launchOptions: { channel: 'chrome' }
			}),
			instances: [{ browser: 'chromium' }]
		}
	}
});
