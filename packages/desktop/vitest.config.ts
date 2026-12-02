import { defineConfig } from 'vitest/config';

// the desktop logic (src/**) is tested alone: no SvelteKit plugin, no Electron
export default defineConfig({
	test: {
		include: ['tests/**/*.test.ts'],
		benchmark: { include: ['tests/**/*.bench.ts'] },
		// shared defaults: docs/monorepo.md#vitest-defaults
		fsModuleCache: true,
		restoreMocks: true,
		unstubGlobals: true,
		unstubEnvs: true,
		environment: 'node',
		// the built @agoldenhub/types loads through Node, not Vite's module runner, whose export getters would slow every
		// call into it and skew benchmarks (no test mocks it): docs/monorepo.md#benchmarks
		server: { deps: { external: [/\/packages\/types\/dist\//] } }
	}
});
