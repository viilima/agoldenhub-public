import { svelte } from '@sveltejs/vite-plugin-svelte';
import { svelteTesting } from '@testing-library/svelte/vite';
import { defineConfig } from 'vitest/config';

// the page's logic and components, without SvelteKit: runes modules (.svelte.ts) and .svelte files compile through
// the Svelte plugin; #lib/* resolves through package.json "imports"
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
		// worker threads: faster than forks here. Not vmThreads: under it a component misses a state change made after an
		// awaited host call (AppCard's "Stop says…" test)
		pool: 'threads',
		setupFiles: ['tests/setup.ts']
	}
});
