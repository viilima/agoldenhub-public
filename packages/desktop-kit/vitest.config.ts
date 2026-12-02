import { defineConfig } from 'vitest/config';

// the desktop logic (src/**) is tested alone: no SvelteKit plugin, no Electron
export default defineConfig({
	test: {
		include: ['tests/**/*.test.ts'],
		benchmark: { include: ['tests/**/*.bench.ts'] },
		environment: 'node'
	}
});
