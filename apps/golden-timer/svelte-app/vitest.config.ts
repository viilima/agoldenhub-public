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
		environment: 'jsdom',
		setupFiles: ['tests/setup.ts']
	}
});
