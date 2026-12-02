import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

// Every workspace's tests in one Vitest process (Vitest projects): one run, one report, one watch. Each project is the
// workspace's own vitest.config.ts, named after its package (`--project @agoldenhub/desktop`). Started through turbo
// (`npm run test`, `npm run test:watch`), which builds @agoldenhub/types and syncs the page first. Per-workspace, cached
// runs are `npm run test:workspaces`. See docs/monorepo.md.
export default defineConfig({
	// compiles the .svelte files no test imports, so coverage counts them (at 0%) instead of failing to parse them.
	// Projects don't inherit it: each workspace's config has its own plugins.
	plugins: [svelte()],
	test: {
		projects: ['packages/*/vitest.config.ts', 'apps/*/*/vitest.config.ts'],
		// `npm run coverage` (`--coverage`). Coverage options only take effect here, not in a project's config.
		// docs/monorepo.md#coverage
		coverage: {
			provider: 'v8',
			// every source file, so files no test imports show up at 0%
			include: ['packages/*/src/**/*.{ts,svelte}', 'apps/*/*/src/**/*.{ts,svelte}'],
			exclude: ['**/*.d.ts'],
			reporter: ['text-summary', 'html', 'json-summary'],
			reportsDirectory: './coverage',
			// still write the report when a test fails (the run still exits non-zero)
			reportOnFailure: true,
			// the run fails when coverage drops below these (about a point under the measured baseline); raise them as
			// coverage grows. docs/monorepo.md#coverage
			thresholds: { statements: 86, branches: 77, functions: 87, lines: 87 }
		}
	}
});
