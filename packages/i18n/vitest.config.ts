import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

// against jsdom's window, storage and navigator; the Svelte plugin compiles @agoldenhub/page's runes modules
export default defineConfig({
	plugins: [svelte()],
	test: {
		include: ['tests/**/*.test.ts'],
		benchmark: { include: ['tests/**/*.bench.ts'] },
		environment: 'jsdom'
	}
});
