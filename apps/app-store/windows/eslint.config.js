import { base, globals, ts } from '@agoldenhub/eslint-config';

export default ts.config(
	{ ignores: ['out/', 'dist/'] },
	...base(import.meta.dirname, ['*.cjs', 'helper/*.cjs']),
	// the Electron main process entry and its build scripts: Node
	{ languageOptions: { globals: globals.node } }
);
