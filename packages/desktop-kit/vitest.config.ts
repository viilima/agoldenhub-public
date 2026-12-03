import { defineConfig } from 'vitest/config';

// the desktop logic (src/**) is tested alone: no SvelteKit plugin, no Electron
export default defineConfig({
	test: {
		include: ['tests/**/*.test.ts'],
		environment: 'node',
		// some tests start and end real processes: seconds on a busy CI runner
		testTimeout: 15_000
	}
});
