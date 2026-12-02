import { base, globals, ts } from '@agoldenhub/eslint-config';

export default ts.config(
	{ ignores: ['out/', 'page/', 'dist/'] },
	...base(import.meta.dirname, ['*.cjs', 'scripts/*.mjs']),
	// the Electron main process and its tests: Node
	{ languageOptions: { globals: globals.node } },
	// src reads the user's machine env at run time (and tests fake it): not inputs of a turbo task
	{ files: ['src/**', 'tests/**'], rules: { 'turbo/no-undeclared-env-vars': 'off' } }
);
