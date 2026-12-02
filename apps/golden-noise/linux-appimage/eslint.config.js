import { base, globals, ts } from '@agoldenhub/eslint-config';

export default ts.config(
	{ ignores: ['out/', 'page/', 'dist/'] },
	...base(import.meta.dirname, ['*.cjs', 'scripts/*.mjs']),
	// the Electron main process and its build config: Node
	{ languageOptions: { globals: globals.node } }
);
