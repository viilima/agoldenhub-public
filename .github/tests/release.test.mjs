// node --test .github/tests (ci.yml's "rules" job): the release rules in .github/release.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import {
	addChangelogSection,
	assertNewer,
	compareVersions,
	hasChangelogEntry,
	planMain,
	releaseVersion
} from '../release.mjs';

test('release/vX.Y.Z gives its version; other branches give null', () => {
	assert.equal(releaseVersion('release/v2.2.0'), '2.2.0');
	assert.equal(releaseVersion('refs/heads/release/v10.0.1'), '10.0.1');
	assert.equal(releaseVersion('feature/x'), null);
	assert.equal(releaseVersion('main'), null);
});

test('any other name under release/ is refused', () => {
	for (const bad of [
		'release/2.2.0',
		'release/v2.2',
		'release/v02.1.0',
		'release/v2.2.0-rc1',
		'release/next'
	])
		assert.throws(() => releaseVersion(bad), /not a release branch name/, bad);
});

test('versions compare by number, two-part tags as .0', () => {
	assert.ok(compareVersions('2.10.0', '2.9.9') > 0);
	assert.equal(compareVersions('v1.2', '1.2.0'), 0);
	assert.ok(compareVersions('2.0.0', 'v2.0.1') < 0);
});

test('a release must be above every tag and not tagged yet', () => {
	const tags = ['v1.2', 'v2.0.0'];
	assert.doesNotThrow(() => assertNewer('2.1.0', tags));
	assert.throws(() => assertNewer('2.0.0', tags), /already released/);
	assert.throws(() => assertNewer('1.9.0', tags), /not above/);
	assert.doesNotThrow(() => assertNewer('0.1.0', []));
});

test('CHANGELOG entries: "## 2.1" stands for 2.1.0, a patch needs its own', () => {
	const log = '# What changed\n\n## 2.1\n\n- x\n\n## 1.8\n';
	assert.ok(hasChangelogEntry(log, '2.1.0'));
	assert.ok(!hasChangelogEntry(log, '2.1.1'));
	assert.ok(!hasChangelogEntry(log, '2.2.0'));
	assert.ok(hasChangelogEntry('## 2.1.1\n', '2.1.1'));
	assert.ok(!hasChangelogEntry('## 2.10\n', '2.1.0'));
});

test('a new CHANGELOG section goes above the newest one', () => {
	const log = '# What changed\n\nNewest first.\n\n## 2.1\n\n- old\n';
	const out = addChangelogSection(log, '2.2.0', '- new');
	assert.equal(out, '# What changed\n\nNewest first.\n\n## 2.2\n\n- new\n\n## 2.1\n\n- old\n');
	assert.ok(
		addChangelogSection('# What changed\n', '1.0.1', '- a').endsWith('## 1.0.1\n\n- a\n\n')
	);
});

test('main: a release only for the merge of its release branch with a new tag', () => {
	process.env.RELEASE_TAGS = 'v2.0.0';
	try {
		assert.equal(planMain('release/v2.1.0', '2.1.0', '2.0.0').release, true);
		assert.equal(planMain('release/v2.1.0', '2.1.0', '2.1.0').release, true);
		assert.equal(planMain('feature/x', '2.1.0', '2.1.0').release, false);
		assert.equal(planMain('release/v2.0.0', '2.0.0', '2.0.0').release, false); // tagged already
		const bumped = planMain('feature/x', '2.1.0', '2.0.0');
		assert.deepEqual([bumped.release, bumped.correct], [false, true]);
		assert.equal(planMain('', '2.1.0', '2.0.0').correct, true); // a direct push
	} finally {
		delete process.env.RELEASE_TAGS;
	}
});

test('git hooks are executable (git skips a hook that is not)', () => {
	const out = execFileSync('git', ['ls-files', '-s', '.config/git-hooks'], { encoding: 'utf8' });
	for (const line of out.trim().split('\n')) assert.match(line, /^100755 /, line);
});
