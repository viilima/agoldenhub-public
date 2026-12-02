import { svelte } from '@sveltejs/vite-plugin-svelte';
import { svelteTesting } from '@testing-library/svelte/vite';
import { defineConfig } from 'vitest/config';

// the page's logic and components, without SvelteKit: runes modules (.svelte.ts) and .svelte files compile through
// the Svelte plugin; #lib/* resolves through package.json "imports"
export default defineConfig({
	plugins: [svelte(), svelteTesting()],
	test: {
		include: ['tests/**/*.test.ts'],
		environment: 'jsdom',
		setupFiles: ['tests/setup.ts'],
		// a file's first test imports the whole screen again after vi.resetModules(), compiling it cold: with every
		// workspace's tests at once (the pre-commit hook, CI) that alone took 6 to 10 s, over Vitest's default 5 s
		testTimeout: 15_000
	}
});
