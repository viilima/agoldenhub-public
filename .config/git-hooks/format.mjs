// Prettier for the git hooks: docs/monorepo.md#pre-commit-hook.
//   node .config/git-hooks/format.mjs staged   formats what is about to be committed and restages it
//   node .config/git-hooks/format.mjs pushed   (pre-push, refs on stdin) checks the files the pushed commits touched, as CI's `prettier --check .` would
// Both read file content from git (the index, or the pushed commit), not from the working tree,
// so they check exactly what lands in the commit.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as prettier from 'prettier';

const NO_SHA = /^0+$/;
// What `prettier .` skips (its default ignore files).
const IGNORE_PATH = ['.gitignore', '.prettierignore'];
const MAX_BUFFER = 256 * 1024 * 1024;

/** @param {string[]} args @param {string | Buffer} [input] */
const git = (args, input) =>
	execFileSync('git', args, { input, maxBuffer: MAX_BUFFER, encoding: 'utf8' });
/** @param {string} out */
const nulList = (out) => out.split('\0').filter(Boolean);

process.chdir(git(['rev-parse', '--show-toplevel']).trim());

/**
 * Prettier options for a file, or null when `prettier .` would skip it (ignored, or no parser).
 * @param {string} path
 */
async function optionsFor(path) {
	const info = await prettier.getFileInfo(path, { ignorePath: IGNORE_PATH });
	if (info.ignored || !info.inferredParser) return null;
	const config = (await prettier.resolveConfig(resolve(path))) ?? {};
	return { ...config, filepath: path };
}

/**
 * Formatted text, or null if prettier can't parse it (the error is printed).
 * @param {string} path @param {string} source @param {prettier.Options} options
 */
async function format(path, source, options) {
	try {
		return await prettier.format(source, options);
	} catch (error) {
		console.error(`✗ ${path}: ${error instanceof Error ? error.message : String(error)}`);
		return null;
	}
}

/** Formats the staged content of each staged file, restages it and formats the working-tree copy. */
async function staged() {
	const paths = nulList(git(['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z']));
	const fixed = [];
	let failed = false;
	for (const path of paths) {
		// `<mode> <sha> <stage>\t<path>`; symlinks (120000) and submodules (160000) aren't text files.
		const [mode, sha = ''] = git(['ls-files', '--stage', '-z', '--', path]).split(/\s/);
		if (mode !== '100644' && mode !== '100755') continue;
		const options = await optionsFor(path);
		if (!options) continue;

		const source = git(['cat-file', 'blob', sha]);
		const formatted = await format(path, source, options);
		if (formatted === null) {
			failed = true;
			continue;
		}
		if (formatted === source) continue;

		const newSha = git(['hash-object', '-w', '--no-filters', '--stdin'], formatted).trim();
		git(['update-index', '--cacheinfo', `${mode},${newSha},${path}`]);
		fixed.push(path);

		// Working tree: the same text if it had nothing unstaged; else format it on its own,
		// so its unstaged hunks stay unstaged (and formatted).
		const worktree = readFileSync(path, 'utf8');
		const formattedWorktree =
			worktree === source ? formatted : await format(path, worktree, options);
		if (formattedWorktree !== null && formattedWorktree !== worktree)
			writeFileSync(path, formattedWorktree);
	}
	if (fixed.length) console.log(`✓ Prettier formatted and restaged:\n  ${fixed.join('\n  ')}`);
	if (failed) {
		console.error('✗ Prettier could not parse the files above; fix them and commit again.');
		process.exit(1);
	}
}

/**
 * Pre-push: reads `<local ref> <local sha> <remote ref> <remote sha>` lines on stdin and checks, at each
 * pushed tip, every file the not-yet-pushed commits touched (all of them on a first push with no remote).
 */
async function pushed() {
	let bad = 0;
	for (const line of readFileSync(0, 'utf8').split('\n')) {
		const [, local = '', , remote = ''] = line.split(' ');
		if (!local || NO_SHA.test(local)) continue; // a branch deletion
		const known = remote && !NO_SHA.test(remote) && exists(remote);
		const range = known ? [`${remote}..${local}`] : [local, '--not', '--remotes'];
		const touched = git([
			'log',
			'--format=',
			'--name-only',
			'-z',
			'--diff-merges=first-parent',
			...range
		]);
		const paths = [...new Set(nulList(touched).map((path) => path.trim()))].filter(Boolean);
		if (!paths.length) continue;
		// `<mode> blob <sha>\t<path>` for the touched paths that still exist at the tip.
		for (const entry of nulList(git(['ls-tree', '-r', '-z', local, '--', ...paths]))) {
			const [meta = '', path = ''] = entry.split('\t');
			const [mode, , blob = ''] = meta.split(' ');
			if (mode !== '100644' && mode !== '100755') continue;
			const options = await optionsFor(path);
			if (!options) continue;
			const source = git(['cat-file', 'blob', blob]);
			const formatted = await format(path, source, options);
			if (formatted === source) continue;
			if (formatted !== null) console.error(`✗ not formatted: ${path}`);
			bad++;
		}
	}
	if (bad) {
		console.error(
			`✗ ${bad} file(s) in the pushed commit(s) would fail CI's \`npm run check-format\`.\n` +
				'  Run `npm run format`, commit the result, push again.'
		);
		process.exit(1);
	}
}

/** @param {string} sha */
function exists(sha) {
	try {
		git(['cat-file', '-e', `${sha}^{commit}`]);
		return true;
	} catch {
		return false;
	}
}

const mode = process.argv[2];
if (mode === 'staged') await staged();
else if (mode === 'pushed') await pushed();
else {
	console.error('usage: node .config/git-hooks/format.mjs staged|pushed');
	process.exit(2);
}
