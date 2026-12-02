import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

// runes modules (.svelte.ts) compile through the Svelte plugin; everything runs against jsdom's window and storage
export default defineConfig({
	plugins: [svelte()],
	test: {
		include: ['tests/**/*.test.ts'],
		benchmark: { include: ['tests/**/*.bench.ts'] },
		environment: 'jsdom'
	}
});
