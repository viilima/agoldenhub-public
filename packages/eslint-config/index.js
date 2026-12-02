// The rules every workspace shares. A workspace's eslint.config.js spreads `base(import.meta.dirname, …)`, plus
// `svelte()` when it has .svelte files, and adds its own parts (browser or Node globals).
import js from '@eslint/js';
import sveltePlugin from 'eslint-plugin-svelte';
import globals from 'globals';
import turbo from 'eslint-plugin-turbo';
import ts from 'typescript-eslint';

export { globals, ts };

/**
 * @param {string} tsconfigRootDir the app's own folder (import.meta.dirname of its eslint.config.js)
 * @param {string[]} [allowDefaultProject] more files outside every tsconfig that still get type-aware linting
 *   (root `*.config.ts` files always do)
 * @returns {import('typescript-eslint').ConfigArray}
 */
export function base(tsconfigRootDir, allowDefaultProject = []) {
	return ts.config(
		{ ignores: ['node_modules/', '.turbo/'] },
		js.configs.recommended,
		...ts.configs.strictTypeChecked,
		// every env var the code reads must be listed in turbo.json (env / passThroughEnv / globalEnv), so caching sees it
		turbo.configs['flat/recommended'],
		{
			languageOptions: {
				parserOptions: {
					projectService: { allowDefaultProject: ['*.config.ts', ...allowDefaultProject] },
					tsconfigRootDir
				}
			},
			rules: {
				// plain strings use '…'; a backtick string is only for ${…}; joining with + becomes a template
				quotes: ['error', 'single', { avoidEscape: true, allowTemplateLiterals: false }],
				'prefer-template': 'error',
				'no-useless-concat': 'error',
				'no-restricted-syntax': [
					'error',
					{
						// quotes alone lets a multi-line backtick string with no ${…} through
						selector:
							'TemplateLiteral[expressions.length=0]:not(TaggedTemplateExpression > TemplateLiteral)',
						message: 'A backtick string needs a ${…}; use a quoted string.'
					}
				],
				'no-empty': ['error', { allowEmptyCatch: true }],
				'@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
				// the settings and status tables are dictionaries keyed by app key: deleting an entry is how they shrink
				'@typescript-eslint/no-dynamic-delete': 'off'
			}
		},
		{
			// config files and build scripts: Node, and no type information
			files: ['**/*.cjs', '**/*.mjs', '**/*.js'],
			extends: [ts.configs.disableTypeChecked],
			rules: { '@typescript-eslint/no-require-imports': 'off' },
			languageOptions: { globals: globals.node }
		}
	);
}

/** Svelte 5 components and runes modules (.svelte, .svelte.ts), type-aware through typescript-eslint */
export function svelte() {
	return ts.config(...sveltePlugin.configs['flat/recommended'], {
		files: ['**/*.svelte', '**/*.svelte.ts'],
		languageOptions: {
			globals: globals.browser,
			parserOptions: { parser: ts.parser, extraFileExtensions: ['.svelte'] }
		}
	});
}
