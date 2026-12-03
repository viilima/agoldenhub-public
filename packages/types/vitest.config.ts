import { defineConfig } from 'vitest/config';

// plain TypeScript that runs everywhere: tested in Node
export default defineConfig({
	test: {
		include: ['tests/**/*.test.ts'],
		benchmark: { include: ['tests/**/*.bench.ts'] },
		// shared defaults: docs/monorepo.md#vitest-defaults
		fsModuleCache: true,
		restoreMocks: true,
		unstubGlobals: true,
		unstubEnvs: true,
		environment: 'node'
	}
});
