import { base, globals, ts } from '@agoldenhub/eslint-config';

export default ts.config(
	{ ignores: ['out/'] },
	...base(import.meta.dirname, ['*.cjs']),
	// the Electron main process and its tests: Node
	{ languageOptions: { globals: globals.node } },
	// the preload runs inside the page, before its scripts: the page's storage and address too
	{ files: ['preload.cjs'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
	// src reads the user's machine env at run time (and tests fake it): not inputs of a turbo task
	{ files: ['src/**', 'tests/**'], rules: { 'turbo/no-undeclared-env-vars': 'off' } }
);
