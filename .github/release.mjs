#!/usr/bin/env node
// The release rules, in one place, for the workflows (and anyone by hand). packages/desktop/docs/packaging.md#releases
//
//   node .github/release.mjs branch <ref>          release/vX.Y.Z → prints X.Y.Z; another release/… name fails;
//                                                  any other branch prints nothing (exit 0)
//   node .github/release.mjs newer <X.Y.Z>         fails unless X.Y.Z is above every v* tag on origin
//   node .github/release.mjs pr <base> <head>      the pull request rules (ci.yml): a version change only from
//                                                  release/v<that version> into main, with a CHANGELOG entry
//   node .github/release.mjs bump <X.Y.Z> [notes]  sets the version everywhere; adds a CHANGELOG section and the
//                                                  release notes from the notes file when CHANGELOG has none yet;
//                                                  prints changed=true|false
//   node .github/release.mjs main [<merged head>]  after a push to main (build.yml): prints version=…, release=true
//                                                  when it is the merge of release/v<version> and v<version> is new,
//                                                  correct=true when the version changed without a release branch
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { FILES, SEMVER, checkVersion, fromRoot, setVersion } from './version.mjs';

const RELEASE_PREFIX = 'release/';
const RELEASE_BRANCH = /^release\/v((0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*))$/;
const CHANGELOG = 'CHANGELOG.md';
const NOTES = '.github/RELEASE-NOTES.md';

class RuleError extends Error {}

/**
 * @param {string} msg
 * @returns {never}
 */
function fail(msg) {
	throw new RuleError(msg);
}

/**
 * The version a branch releases: X.Y.Z for release/vX.Y.Z, null for a branch that is no release branch.
 * @param {string} ref a branch name, with or without refs/heads/
 */
export function releaseVersion(ref) {
	const name = ref.replace(/^refs\/heads\//, '');
	if (!name.startsWith(RELEASE_PREFIX)) return null;
	const m = RELEASE_BRANCH.exec(name);
	if (!m?.[1])
		fail(
			`"${name}" is not a release branch name. Release branches are release/v<MAJOR>.<MINOR>.<PATCH>, ` +
				`e.g. release/v2.2.0 (no other names under release/). Push it again under that name and delete this one.`
		);
	return m[1];
}

/**
 * Numbers of a tag or version: v1.2 → [1, 2, 0]
 * @param {string} v
 */
const parts = (v) => {
	const n = v.replace(/^v/, '').split('.').map(Number);
	return [n[0] ?? 0, n[1] ?? 0, n[2] ?? 0];
};

/**
 * < 0, 0, > 0 like a sort comparator
 * @param {string} a
 * @param {string} b
 */
export function compareVersions(a, b) {
	const [x, y] = [parts(a), parts(b)];
	for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
	return 0;
}

/** the v* tags on origin (RELEASE_TAGS, space-separated, replaces them in tests) */
function tags() {
	if (process.env.RELEASE_TAGS !== undefined)
		return process.env.RELEASE_TAGS.split(/\s+/).filter(Boolean);
	const out = execFileSync('git', ['ls-remote', '--tags', '--refs', 'origin', 'v*'], {
		encoding: 'utf8'
	});
	return out
		.split('\n')
		.map((line) => line.split('refs/tags/')[1] ?? '')
		.filter((t) => /^v\d/.test(t));
}

/** @param {string} version */
export function assertNewer(version, known = tags()) {
	if (known.includes(`v${version}`))
		fail(`v${version} is already released: pick the next version.`);
	const newest = [...known].sort(compareVersions).at(-1);
	if (newest && compareVersions(version, newest) <= 0)
		fail(`${version} is not above the newest release (${newest}): pick a higher version.`);
}

/** The CHANGELOG heading of a version: "2.1" for 2.1.0 (the file's style), "2.1.1" otherwise. @param {string} v */
const heading = (v) => (v.endsWith('.0') ? v.slice(0, -2) : v);

/** @param {string} text @param {string} version */
export function hasChangelogEntry(text, version) {
	const names = [...new Set([version, heading(version)])].map((n) => n.replaceAll('.', '\\.'));
	return new RegExp(`^## (${names.join('|')})(\\s|$)`, 'm').test(text);
}

function currentVersion() {
	const { version, wrong } = checkVersion();
	if (wrong.length)
		fail(
			`every version must be the same MAJOR.MINOR.PATCH (${version}): ${wrong.map((w) => `${w.f}: ${w.v}`).join(', ')}`
		);
	return version;
}

/** the version at a git revision, or null when git can't show it (shallow clone, no such file) @param {string} rev */
function versionAt(rev) {
	try {
		const pkg = JSON.parse(
			execFileSync('git', ['show', `${rev}:${FILES[0]}`], {
				encoding: 'utf8',
				stdio: ['ignore', 'pipe', 'ignore']
			})
		);
		return String(pkg.version);
	} catch {
		return null;
	}
}

/** the pull request rules @param {string} base @param {string} head */
export function checkPullRequest(base, head) {
	const version = currentVersion();
	const release = releaseVersion(head);
	if (base !== 'main') return `into ${base}: no release rules`;
	if (release) {
		if (version !== release)
			fail(
				`${head} releases ${release}, but the version is ${version}. The "Release branch" workflow sets it when ` +
					`the branch is pushed; or run \`node .github/release.mjs bump ${release}\` and push.`
			);
		assertNewer(release);
		if (!hasChangelogEntry(fs.readFileSync(fromRoot(CHANGELOG), 'utf8'), release))
			fail(`${CHANGELOG} has no "## ${heading(release)}" section: add what changed for users.`);
		return `release ${release}: version, tag and CHANGELOG are in order`;
	}
	const before = versionAt('origin/main');
	if (before === null)
		fail('could not read the version on origin/main (fetch it first: git fetch origin main)');
	if (version !== before)
		fail(
			`the version changes (${before} → ${version}) outside a release branch. Leave it at ${before} here; ` +
				`to release, push a branch release/v${version} from main and merge its pull request.`
		);
	return `no version change (${version})`;
}

/**
 * The CHANGELOG with a new section for `version` above the newest one.
 * @param {string} text @param {string} version @param {string} notes markdown list of changes
 */
export function addChangelogSection(text, version, notes) {
	const section = `## ${heading(version)}\n\n${notes.trim()}\n\n`;
	const at = text.search(/^## /m);
	return at === -1
		? `${text.trimEnd()}\n\n${section}`
		: text.slice(0, at) + section + text.slice(at);
}

/** @param {string} version @param {string | undefined} notesFile */
function bump(version, notesFile) {
	if (!SEMVER.test(version)) fail(`not a MAJOR.MINOR.PATCH version: ${version}`);
	let changed = false;
	if (checkVersion().version !== version || checkVersion().wrong.length) {
		setVersion(version);
		changed = true;
	}
	const log = fs.readFileSync(fromRoot(CHANGELOG), 'utf8');
	if (!hasChangelogEntry(log, version)) {
		const notes =
			(notesFile && fs.existsSync(notesFile) && fs.readFileSync(notesFile, 'utf8').trim()) ||
			'- (what changed for users)';
		fs.writeFileSync(fromRoot(CHANGELOG), addChangelogSection(log, version, notes));
		fs.writeFileSync(fromRoot(NOTES), `## What changed\n\n${notes}\n`);
		changed = true;
	}
	return changed;
}

/** what a push to main means @param {string} mergedHead the head branch of the pull request it merged, or '' */
export function planMain(
	mergedHead,
	version = currentVersion(),
	before = versionAt('HEAD^') ?? version
) {
	const out = { version, release: false, correct: false, note: '' };
	if (tags().includes(`v${version}`))
		out.note = `v${version} is already released: nothing to build.`;
	else if (mergedHead === `${RELEASE_PREFIX}v${version}`) {
		out.release = true;
		out.note = `releasing v${version} (merged from ${mergedHead})`;
	} else if (version !== before) {
		out.correct = true;
		out.note =
			`the version changed (${before} → ${version}) without a release branch: ` +
			`release/v${version} is created from main; merge its pull request to release.`;
	} else
		out.note = `v${version} is not released yet; push release/v<version> from main and merge it to release.`;
	return out;
}

/** @param {string[]} argv */
function main(argv) {
	const [cmd, a = '', b = ''] = argv;
	switch (cmd) {
		case 'branch': {
			const v = releaseVersion(a);
			if (v) console.log(v);
			return;
		}
		case 'newer':
			if (!SEMVER.test(a)) fail(`not a MAJOR.MINOR.PATCH version: ${a}`);
			assertNewer(a);
			console.log(`${a} is new`);
			return;
		case 'pr':
			console.log(checkPullRequest(a, b));
			return;
		case 'bump':
			console.log(`changed=${bump(a, b || undefined)}`);
			return;
		case 'main': {
			const plan = planMain(a);
			console.log(`version=${plan.version}\nrelease=${plan.release}\ncorrect=${plan.correct}`);
			console.error(plan.note);
			return;
		}
		default:
			fail(`usage: node .github/release.mjs branch|newer|pr|bump|main … (see the top of the file)`);
	}
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	try {
		main(process.argv.slice(2));
	} catch (e) {
		if (!(e instanceof RuleError)) throw e;
		console.error(
			process.env.GITHUB_ACTIONS ? `::error title=Release rules::${e.message}` : e.message
		);
		process.exit(1);
	}
}
