#!/usr/bin/env node
// Finds code written twice across this monorepo's workspaces: the same run of lines, the same CSS rule, the same
// exported name. Every hit is a question, "should this be one thing in a package?", not a verdict.
// Usage: node .claude/skills/create-agolden-app/scripts/find-duplicates.mjs [--app <name>] [--min-lines <n>] [--all]
//   --app <name>     only report hits that involve apps/<name>/ (the app being built)
//   --min-lines <n>  how many meaningful lines in a row count as a copy (default 6)
//   --all            also report copies inside one workspace (default: only between workspaces)
// Prints Markdown and always exits 0: it advises, the checks that fail a build are in check-app.mjs.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const app = option('--app');
const minLines = Number(option('--min-lines') ?? 6);
const everywhere = args.includes('--all');

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const GENERATED = new Set([
	'node_modules',
	'build',
	'out',
	'dist',
	'page',
	'native',
	'.svelte-kit',
	'.turbo',
	'.gradle',
	'tests'
]);
const SOURCE = /\.(ts|svelte|css|java|cjs|mjs|js)$/;
// settings files look alike on purpose
const SETTINGS = /(\.config\.(c|m)?(j|t)s$|^tsconfig.*\.json$|\.d\.ts$)/;

/** source files under `dir` (relative to the repo root) */
function walk(dir) {
	if (!fs.existsSync(path.join(root, dir))) return [];
	const found = [];
	for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
		const rel = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			if (!GENERATED.has(entry.name)) found.push(...walk(rel));
		} else if (SOURCE.test(entry.name) && !SETTINGS.test(entry.name)) found.push(rel);
	}
	return found;
}
const dirs = (dir) =>
	fs.existsSync(path.join(root, dir))
		? fs
				.readdirSync(path.join(root, dir), { withFileTypes: true })
				.filter((e) => e.isDirectory())
				.map((e) => path.join(dir, e.name))
		: [];

// a workspace is apps/<app>/<part> or packages/<name>; its group is the app or the package
const workspaces = [...dirs('apps').flatMap(dirs), ...dirs('packages')];
const files = workspaces.flatMap((workspace) =>
	walk(workspace).map((file) => ({
		file,
		workspace,
		group: workspace.startsWith('apps/') ? path.dirname(workspace) : workspace,
		text: fs.readFileSync(path.join(root, file), 'utf8')
	}))
);
const involvesApp = (...hits) => !app || hits.some((hit) => hit.group === `apps/${app}`);
const out = [];
const say = (line = '') => out.push(line);

// ---- 1. the same run of lines in two files ----
const NOISE = /^([{}()[\];,]*|<\/?\w*>?|\/\/.*|\/?\*.*|import\b.*|export \{.*|@Override|else \{?)$/;
/** the lines that carry meaning, without their indentation, each with its line number */
const meaningful = (text) =>
	text
		.split('\n')
		.map((line, index) => ({ line: line.trim().replace(/\s+/g, ' '), number: index + 1 }))
		.filter(({ line }) => !NOISE.test(line));

const windows = new Map();
for (const entry of files) {
	entry.lines = meaningful(entry.text);
	for (let start = 0; start + minLines <= entry.lines.length; start++) {
		const key = entry.lines
			.slice(start, start + minLines)
			.map((l) => l.line)
			.join('\n');
		if (!windows.has(key)) windows.set(key, []);
		windows.get(key).push({ entry, start });
	}
}
// pair up the files that share a window, then join neighbouring windows into one run
const pairs = new Map();
for (const places of windows.values()) {
	if (places.length < 2 || places.length > 12) continue;
	for (let a = 0; a < places.length; a++)
		for (let b = a + 1; b < places.length; b++) {
			const [first, second] = [places[a], places[b]].sort((x, y) =>
				x.entry.file.localeCompare(y.entry.file)
			);
			if (first.entry === second.entry) continue;
			if (!everywhere && first.entry.workspace === second.entry.workspace) continue;
			if (!involvesApp(first.entry, second.entry)) continue;
			const key = `${first.entry.file}\0${second.entry.file}`;
			if (!pairs.has(key)) pairs.set(key, { a: first.entry, b: second.entry, starts: [] });
			pairs.get(key).starts.push([first.start, second.start]);
		}
}
const runs = [];
for (const { a, b, starts } of pairs.values()) {
	starts.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
	const used = new Set();
	for (const [startA, startB] of starts) {
		if (used.has(`${startA},${startB}`)) continue;
		let length = 0;
		while (starts.some(([x, y]) => x === startA + length && y === startB + length)) {
			used.add(`${startA + length},${startB + length}`);
			length++;
		}
		const lines = length + minLines - 1;
		runs.push({
			a,
			b,
			lines,
			fromA: a.lines[startA].number,
			toA: a.lines[startA + lines - 1].number,
			fromB: b.lines[startB].number,
			toB: b.lines[startB + lines - 1].number
		});
	}
}
runs.sort((x, y) => y.lines - x.lines);
const where = (x, y) =>
	x.group !== y.group
		? x.group.startsWith('packages/') || y.group.startsWith('packages/')
			? 'app and package'
			: 'two apps'
		: x.workspace !== y.workspace
			? 'two parts of one app'
			: 'one workspace';

say(`# Written twice${app ? ` (involving apps/${app})` : ''}`);
say();
say(`## Same lines in two files (${runs.length} runs of ${minLines}+ meaningful lines)`);
say();
if (runs.length) {
	say('| Lines | Between | File | and file |');
	say('| ----- | ------- | ---- | -------- |');
	for (const run of runs.slice(0, 60))
		say(
			`| ${run.lines} | ${where(run.a, run.b)} | \`${run.a.file}:${run.fromA}-${run.toA}\` | \`${run.b.file}:${run.fromB}-${run.toB}\` |`
		);
	if (runs.length > 60) say(`… and ${runs.length - 60} shorter ones.`);
} else say('None.');

// ---- 2. the same CSS rule body under two selectors or in two files ----
const rules = new Map();
for (const entry of files) {
	const css = entry.file.endsWith('.css')
		? [entry.text]
		: entry.file.endsWith('.svelte')
			? [...entry.text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1])
			: [];
	for (const sheet of css)
		for (const rule of sheet.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
			const declarations = rule[2]
				.split(';')
				.map((d) => d.trim().replace(/\s+/g, ' '))
				.filter(Boolean)
				.sort();
			if (declarations.length < 3) continue;
			const key = declarations.join(';');
			if (!rules.has(key)) rules.set(key, []);
			rules.get(key).push({ entry, selector: rule[1].trim().replace(/\s+/g, ' ') });
		}
}
const sameRules = [...rules.entries()]
	.map(([body, uses]) => ({ body, uses }))
	.filter(
		({ uses }) =>
			new Set(uses.map((u) => u.entry.file)).size > 1 && involvesApp(...uses.map((u) => u.entry))
	)
	.sort((x, y) => y.body.length - x.body.length);
say();
say(`## Same CSS declarations in more than one file (${sameRules.length})`);
say();
if (sameRules.length)
	for (const { body, uses } of sameRules.slice(0, 40)) {
		say(`- \`${body.length > 110 ? `${body.slice(0, 110)}…` : body}\``);
		for (const use of uses) say(`  - \`${use.selector}\` in \`${use.entry.file}\``);
	}
else say('None.');

// ---- 3. the same exported name in two apps, or in an app and a package ----
const names = new Map();
for (const entry of files) {
	if (!/\.ts$/.test(entry.file)) continue;
	for (const match of entry.text.matchAll(
		/^export (?:declare )?(?:async )?(function|class|const|let|type|interface|enum) (\w+)/gm
	)) {
		if (!names.has(match[2])) names.set(match[2], []);
		names.get(match[2]).push({ entry, kind: match[1] });
	}
}
const sameNames = [...names.entries()]
	.filter(
		([, uses]) =>
			new Set(uses.map((u) => u.entry.group)).size > 1 && involvesApp(...uses.map((u) => u.entry))
	)
	.sort(([x], [y]) => x.localeCompare(y));
say();
say(`## Same exported name in more than one app or package (${sameNames.length})`);
say();
say(
	sameNames.length
		? 'Open both: the same name often means the same job (then keep one, in a package), sometimes only the same word.'
		: 'None.'
);
if (sameNames.length) say();
for (const [name, uses] of sameNames)
	say(`- \`${name}\`: ${uses.map((u) => `${u.kind} in \`${u.entry.file}\``).join('; ')}`);

console.log(out.join('\n'));
