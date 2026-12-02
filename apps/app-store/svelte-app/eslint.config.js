import { base, globals, svelte, ts } from '@agoldenhub/eslint-config';

export default ts.config(
	{ ignores: ['build/', '.svelte-kit/'] },
	...base(import.meta.dirname, ['*.mjs', 'wdio.conf.ts']),
	...svelte(),
	{ files: ['src/**'], languageOptions: { globals: globals.browser } }
);
