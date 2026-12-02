import { svelte } from '@sveltejs/vite-plugin-svelte';
import { svelteTesting } from '@testing-library/svelte/vite';
import { defineConfig } from 'vitest/config';

// components render into jsdom; svelteTesting() picks Svelte's browser build and cleans the DOM after each test
export default defineConfig({
	plugins: [svelte(), svelteTesting()],
	test: {
		include: ['tests/**/*.test.ts'],
		benchmark: { include: ['tests/**/*.bench.ts'] },
		// shared defaults: docs/monorepo.md#vitest-defaults
		fsModuleCache: true,
		restoreMocks: true,
		unstubGlobals: true,
		unstubEnvs: true,
		environment: 'jsdom',
		setupFiles: ['tests/setup.ts']
	}
});
