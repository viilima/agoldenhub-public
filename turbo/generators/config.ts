// `turbo gen app`: scaffolds a new app as apps/<name>/{svelte-app,android,linux-appimage,windows}, the same four
// folders apps/app-store has: a SvelteKit page, and three minimal shells (a window / WebView) that show its build.
// Templates: templates/app/. How to use it: CLAUDE.md#starting-a-new-app.
import { execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { PlopTypes } from '@turbo/gen';

/** what turbo gen adds to the answers: where the repository is */
interface TurboData {
	turbo: { paths: { root: string } };
}
const rootOf = (data: unknown): string => (data as TurboData).turbo.paths.root;

/** the root package.json's devDependencies: the one place every third-party version is declared (docs/monorepo.md#dependency-versions) */
function rootVersions(root: string): Record<string, string> {
	const pkg: unknown = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
	return (pkg as { devDependencies?: Record<string, string> }).devDependencies ?? {};
}

export default function generator(plop: PlopTypes.NodePlopAPI): void {
	// "golden-notes" -> "goldennotes": Java package and app id segments allow no dashes
	plop.setHelper('flat', (s: string) => s.replace(/[^a-z0-9]/g, ''));
	// {{ver "electron"}}: "*", once the root package.json declares that package (it holds the version)
	plop.setHelper('ver', (name: string, options: { data: { root: unknown } }) => {
		if (!rootVersions(rootOf(options.data.root))[name])
			throw new Error(
				`turbo gen app: add ${name} to the root package.json's devDependencies first`
			);
		return '*';
	});

	/** what a name and a title may be: they end up in paths, package names, a command line and the templates */
	const NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
	const TITLE = /^[A-Za-z][A-Za-z0-9]*$/;

	plop.setGenerator('app', {
		description: 'A new app: apps/<name>/{svelte-app,android,linux-appimage,windows}',
		prompts: [
			{
				type: 'input',
				name: 'name',
				message: 'Folder and package name (kebab-case, e.g. golden-notes):',
				validate: (input: string) =>
					NAME.test(input)
						? true
						: 'lowercase letters, digits and single dashes, starting with a letter'
			},
			{
				type: 'input',
				name: 'title',
				message: 'Product name (window title, exe / AppImage name, e.g. aGoldenNotes):',
				default: (answers: { name: string }) =>
					(plop.getHelper('pascalCase') as (s: string) => string)(answers.name),
				validate: (input: string) =>
					TITLE.test(input) ? true : 'letters and digits, starting with a letter'
			}
		],
		actions: [
			(answers) => {
				// checked again here: answers given with --args may not go through the prompts' validate
				const { name, title } = answers as { name: string; title: string };
				if (!NAME.test(name)) throw new Error(`not a name: ${name}`);
				if (!TITLE.test(title)) throw new Error(`not a title: ${title}`);
				const dir = path.join(rootOf(answers), 'apps', name);
				if (fs.existsSync(dir)) throw new Error(`${dir} already exists`);
				return `apps/${(answers as { name: string }).name}/ is free`;
			},
			{
				type: 'addMany',
				destination: '{{ turbo.paths.root }}/apps/{{ name }}',
				base: 'templates/app',
				templateFiles: 'templates/app/**',
				globOptions: { dot: true },
				abortOnFail: true
			},
			// the root files that know each page by name: the root Vitest run waits for its `svelte-kit sync`
			// (its tsconfig extends a generated file), and the root typecheck covers its vite.config.mjs
			(answers) => {
				const root = rootOf(answers);
				const name = (answers as { name: string }).name;
				const turboFile = path.join(root, 'turbo.json');
				const turbo = JSON.parse(fs.readFileSync(turboFile, 'utf8')) as {
					tasks: Record<string, { dependsOn?: string[] }>;
				};
				for (const task of [
					'//#vitest:run',
					'//#vitest:watch',
					'//#vitest:coverage',
					'//#vitest:bench'
				]) {
					const deps = turbo.tasks[task]?.dependsOn;
					if (!deps) throw new Error(`turbo.json: no dependsOn in ${task}`);
					deps.push(`@agoldenhub/${name}-svelte-app#sync`);
				}
				fs.writeFileSync(turboFile, JSON.stringify(turbo, null, '\t') + '\n');
				const tsFile = path.join(root, 'tsconfig.json');
				const ts = JSON.parse(fs.readFileSync(tsFile, 'utf8')) as { include: string[] };
				ts.include.push(`apps/${name}/svelte-app/vite.config.mjs`);
				fs.writeFileSync(tsFile, JSON.stringify(ts, null, '\t') + '\n');
				return 'turbo.json and tsconfig.json know the new page';
			},
			// links the four new workspaces (they're found by the "apps/*/*" workspace glob), then formats what was written
			(answers) => {
				const root = rootOf(answers);
				execSync('npm install --no-audit --no-fund', { cwd: root, stdio: 'inherit' });
				execFileSync(
					'npx',
					[
						'prettier',
						'--write',
						'--log-level',
						'warn',
						`apps/${(answers as { name: string }).name}`,
						'turbo.json',
						'tsconfig.json'
					],
					{ cwd: root, stdio: 'inherit', shell: process.platform === 'win32' }
				);
				return 'npm install and prettier: the new workspaces are linked and formatted';
			}
		]
	});
}
