#!/usr/bin/env node
// The guardrails of the create-agolden-app skill, as a program: is apps/<name>/ wired, tested, typed and documented
// the way apps/app-store is? Run it whenever you pick the work up and before every commit.
// Usage: node .claude/skills/create-agolden-app/scripts/check-app.mjs <name>
// Prints "MUST FIX" lines (exit code 1 while any is left) and "LOOK AT" lines (each needs a fix or a reason in the
// final report). It reads files only: lint, typecheck, tests and the build are separate commands (SKILL.md, Gates).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const name = process.argv[2];
if (!name || !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(name)) {
	console.error('usage: check-app.mjs <name>   (the folder under apps/, e.g. golden-timer)');
	process.exit(2);
}
const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const at = (...parts) => path.join(root, ...parts);
const exists = (...parts) => fs.existsSync(at(...parts));
const read = (...parts) => (exists(...parts) ? fs.readFileSync(at(...parts), 'utf8') : '');
const json = (...parts) => {
	try {
		return JSON.parse(read(...parts));
	} catch {
		return {};
	}
};
const must = [];
const look = [];
const ok = [];
const check = (passed, list, message) => (passed ? ok : list).push(message);

const app = `apps/${name}`;
const page = `${app}/svelte-app`;
const pagePackage = `@agoldenhub/${name}-svelte-app`;
const PARTS = ['svelte-app', 'windows', 'linux-appimage', 'android'];

// ---- the work is somewhere safe, and the next agent can find it ----
const branch = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
	cwd: root,
	encoding: 'utf8'
}).trim();
const progressFile = `.claude/${name}-app-build.md`;
const progress = read(progressFile);
const noted = (label) =>
	new RegExp(`^${label}:\\s*\`?([^\`\\n]+)`, 'm').exec(progress)?.[1]?.trim();
check(
	!['main', 'master', noted('Base')].includes(branch),
	must,
	`on branch "${branch}": the app is built on its own branch (app/${name}), never on main or the base branch`
);
check(
	Boolean(progress),
	must,
	`${progressFile} is missing: the next agent has nothing to resume from`
);
if (progress) {
	check(
		noted('Branch') === branch,
		must,
		`${progressFile} says Branch: ${noted('Branch') ?? '(nothing)'}, but this is ${branch}`
	);
	const lines = progress.trimEnd().split('\n').length;
	check(
		lines <= 60,
		look,
		`${progressFile} is ${lines} lines: keep it near 50 (what is left, not what happened)`
	);
}

// ---- the four workspaces and their docs ----
for (const part of PARTS) {
	check(
		exists(app, part),
		must,
		`${app}/${part}/ is missing (scaffold with \`npx turbo gen app\`)`
	);
	check(exists(app, part, 'README.md'), must, `${app}/${part}/README.md is missing`);
}
check(exists(app, 'README.md'), must, `${app}/README.md is missing`);
check(
	read('docs/claude/doc-index.md').includes(`${page}/README.md`),
	must,
	`docs/claude/doc-index.md has no line for ${page}/README.md`
);
check(
	read('docs/monorepo.md').includes(pagePackage),
	must,
	`docs/monorepo.md's workspace table has no row for ${pagePackage}`
);

// ---- the page is wired like apps/app-store/svelte-app ----
const pkg = json(page, 'package.json');
const reference = json('apps/app-store/svelte-app/package.json');
check(
	pkg.imports?.['#lib/*'] === './src/lib/*',
	must,
	`${page}/package.json has no "imports": { "#lib/*": "./src/lib/*" }`
);
check(
	Boolean(pkg.dependencies?.['@agoldenhub/svelte-components']),
	must,
	`${page} does not depend on @agoldenhub/svelte-components (the themes and components every aGolden page uses)`
);
check(
	Boolean(pkg.dependencies?.['@agoldenhub/types']),
	look,
	`${page} does not depend on @agoldenhub/types: saved data and host answers are narrowed with its guards`
);
for (const script of ['build', 'typecheck', 'lint', 'test'])
	check(Boolean(pkg.scripts?.[script]), must, `${page}/package.json has no "${script}" script`);
for (const [dependency, version] of Object.entries({
	...pkg.dependencies,
	...pkg.devDependencies
})) {
	const theirs = reference.devDependencies?.[dependency] ?? reference.dependencies?.[dependency];
	if (theirs)
		check(
			theirs === version,
			must,
			`${page}: ${dependency} is ${version}, apps/app-store/svelte-app has ${theirs} (one version across the repo)`
		);
	else if (!dependency.startsWith('@agoldenhub/'))
		look.push(
			`${page}: ${dependency} is a dependency no other page has: it ends up inlined in index.html; say why it is needed`
		);
}
check(exists(page, 'vitest.config.ts'), must, `${page}/vitest.config.ts is missing`);
check(
	/@agoldenhub\/svelte-components\/theme\.css/.test(read(page, 'src/routes/+layout.svelte')),
	must,
	`${page}/src/routes/+layout.svelte does not import @agoldenhub/svelte-components/theme.css`
);
check(
	!read(page, 'src/routes/+page.svelte').includes('Scaffolded by'),
	look,
	`${page}/src/routes/+page.svelte is still the scaffold's placeholder`
);
const turbo = json('turbo.json');
for (const task of ['//#vitest:run', '//#vitest:watch'])
	check(
		Boolean(turbo.tasks?.[task]?.dependsOn?.includes(`${pagePackage}#sync`)),
		must,
		`turbo.json: "${task}" does not depend on "${pagePackage}#sync" (the root \`npm run test\` needs the page's generated tsconfig)`
	);
check(
	Boolean(json('tsconfig.json').include?.includes(`${page}/vite.config.mjs`)),
	look,
	`the root tsconfig.json does not include ${page}/vite.config.mjs (the root typecheck covers the other page's)`
);

// ---- sources: tests beside them, nothing that hides an error ----
const SKIP = new Set([
	'node_modules',
	'build',
	'out',
	'dist',
	'page',
	'native',
	'.svelte-kit',
	'.turbo'
]);
function walk(dir) {
	if (!exists(dir)) return [];
	const found = [];
	for (const entry of fs.readdirSync(at(dir), { withFileTypes: true })) {
		const rel = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			if (!SKIP.has(entry.name)) found.push(...walk(rel));
		} else found.push(rel);
	}
	return found;
}
const lib = walk(`${page}/src/lib`);
const tests = new Set(walk(`${page}/tests`));
check(
	[...tests].some((t) => t.endsWith('.test.ts')),
	must,
	`${page}/tests/ has no *.test.ts`
);
const untested = lib
	.filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts') && path.basename(f) !== 'index.ts')
	.filter((f) => {
		const mirrored = f
			.replace(`${page}/src/lib/`, `${page}/tests/`)
			.replace(/(\.svelte)?\.ts$/, '');
		return !tests.has(`${mirrored}.test.ts`) && !tests.has(`${mirrored}.svelte.test.ts`);
	});
for (const file of untested)
	look.push(
		`no test for ${file} (expected ${file.replace('/src/lib/', '/tests/').replace(/(\.svelte)?\.ts$/, '.test.ts')})`
	);
const components = lib.filter((f) => f.endsWith('.svelte'));
const testedComponents = components.filter((f) =>
	tests.has(f.replace(`${page}/src/lib/`, `${page}/tests/`).replace(/\.svelte$/, '.test.ts'))
);
if (components.length)
	ok.push(`${testedComponents.length} of ${components.length} components have a test of their own`);

const RULES = [
	[must, /@ts-ignore|@ts-nocheck/, 'switches the type checker off'],
	[must, /\bas any\b|:\s*any\b|<any>|\bany\[\]/, 'uses `any`: make it `unknown` and narrow it'],
	[must, /\beval\(|new Function\(/, 'runs text as code'],
	[look, /@ts-expect-error/, 'expects a type error: say why in a comment, or fix the type'],
	[look, /eslint-disable/, 'turns a lint rule off: say why in a comment, or fix the code'],
	[look, /\bas unknown as\b/, 'forces a type: narrow with a guard'],
	[
		look,
		/\{@html\b|\.innerHTML\s*=|insertAdjacentHTML/,
		'writes HTML from a string: only ever from text this app wrote'
	],
	[look, /\bconsole\.log\(/, 'leftover console.log'],
	[look, /from '(\.\.\/){2,}/, "climbs out with ../../: import through '#lib/…'"]
];
const code = PARTS.flatMap((part) => [
	...walk(`${app}/${part}/src`),
	...walk(`${app}/${part}/tests`)
]).filter((f) => /\.(ts|svelte|cjs|mjs|js)$/.test(f));
for (const file of code) {
	const text = read(file);
	const lines = text.split('\n');
	lines.forEach((line, index) => {
		for (const [list, pattern, why] of RULES)
			if (pattern.test(line) && !(why.includes('../../') && file.includes('/tests/')))
				list.push(`${file}:${index + 1} ${why}`);
		const other = /from '(?:@agoldenhub\/([a-z0-9-]+)-svelte-app|[^']*\/apps\/([a-z0-9-]+)\/)/.exec(
			line
		);
		if (other && (other[1] ?? other[2]) !== name)
			look.push(
				`${file}:${index + 1} imports from another app: code two apps need belongs in a package`
			);
		if (
			/\blocalStorage\./.test(line) &&
			!/\/(storage|boot)\.ts$/.test(file) &&
			!file.includes('/tests/')
		)
			look.push(
				`${file}:${index + 1} touches localStorage directly: go through the storage helpers, which never throw`
			);
	});
	if (lines.length > 400 && !file.includes('/tests/'))
		look.push(`${file} is ${lines.length} lines: split it (files here stay under 400)`);
}
// colours come from the theme, so all three themes keep working
for (const file of walk(`${page}/src`).filter((f) => /\.(css|svelte)$/.test(f))) {
	const css = file.endsWith('.css')
		? read(file)
		: [...read(file).matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
	const colours = css
		.replace(/\/\*[\s\S]*?\*\//g, '')
		.match(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/g);
	if (colours)
		look.push(
			`${file} has ${colours.length} hard-coded colour${colours.length > 1 ? 's' : ''}: use a theme variable (packages/svelte-components/docs/components.md) where one means the same, and check the rest in Light and AMOLED`
		);
}

// ---- report ----
const section = (title, list) => {
	if (!list.length) return;
	console.log(`\n${title} (${list.length})`);
	for (const line of list) console.log(`  - ${line}`);
};
console.log(`check-app ${name}: ${ok.length} checks passed`);
section('MUST FIX', must);
section('LOOK AT (fix, or give the reason in the final report)', look);
if (!must.length && !look.length) console.log('Nothing to fix.');
process.exit(must.length ? 1 : 0);
