// Turns Vitest's JSON reports into the README badges: one shields.io endpoint file per badge
// (https://shields.io/badges/endpoint-badge) plus benchmarks.md, all written to <out-dir>.
// Run by .github/workflows/badges.yml; see docs/monorepo.md#readme-badges.
//
//   node .github/scripts/badges.mjs <tests.json> <coverage-summary.json> <bench.json> <out-dir>
//
// A missing or unreadable input gives a grey "unknown" badge instead of failing the run.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [testsPath, coveragePath, benchPath, outDir] = process.argv.slice(2);
if (!testsPath || !coveragePath || !benchPath || !outDir) {
	console.error(
		'usage: node badges.mjs <tests.json> <coverage-summary.json> <bench.json> <out-dir>'
	);
	process.exit(2);
}

/** @param {string} path @returns {any} parsed JSON, or undefined when the file is missing or invalid */
function readJson(path) {
	try {
		return JSON.parse(readFileSync(path, 'utf8'));
	} catch (error) {
		console.warn(`badges: cannot read ${path}: ${error instanceof Error ? error.message : error}`);
		return undefined;
	}
}

/** @param {unknown} value @returns {value is number} */
const isCount = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0;

/** @param {number} pct @param {[number, string][]} steps highest threshold first @returns {string} */
const colorFor = (pct, steps) => steps.find(([min]) => pct >= min)?.[1] ?? 'red';

/** @param {string} label @param {string} message @param {string} color */
const badge = (label, message, color) => ({ schemaVersion: 1, label, message, color });

const unknown = (/** @type {string} */ label) => badge(label, 'unknown', 'lightgrey');

/** Rounds down, so 1251 of 1252 shows 99.9%, never a false 100%. @param {number} part @param {number} whole */
const percent = (part, whole) => (whole === 0 ? 100 : Math.floor((part / whole) * 1000) / 10);

// Tests: "1251/1252 passed (99.9%)". Todo and skipped tests count in the total but not as passed.
function testsBadge() {
	const report = readJson(testsPath);
	const { numPassedTests: passed, numFailedTests: failed, numTotalTests: total } = report ?? {};
	if (!isCount(passed) || !isCount(failed) || !isCount(total)) return unknown('tests');
	const pct = percent(passed, total);
	const color =
		failed > 0
			? 'red'
			: colorFor(pct, [
					[100, 'brightgreen'],
					[95, 'green'],
					[80, 'yellow']
				]);
	return badge('tests', `${passed}/${total} passed (${pct}%)`, color);
}

// Coverage: line coverage over every source file (vitest.config.mjs includes untested files at 0%).
function coverageBadge() {
	const pct = readJson(coveragePath)?.total?.lines?.pct;
	if (!isCount(pct)) return unknown('coverage');
	const color = colorFor(pct, [
		[90, 'brightgreen'],
		[80, 'green'],
		[70, 'yellowgreen'],
		[60, 'yellow'],
		[50, 'orange']
	]);
	return badge('coverage', `${pct}%`, color);
}

/**
 * Benchmarks: the badge counts passing benchmark tests; benchmarks.md lists each one's speed.
 * @returns {{ json: ReturnType<typeof badge>, markdown: string }}
 */
function benchmarks() {
	const report = readJson(benchPath);
	const { numPassedTests: passed, numTotalTests: total, testResults } = report ?? {};
	if (!isCount(passed) || !isCount(total) || !Array.isArray(testResults)) {
		return { json: unknown('benchmarks'), markdown: '# Benchmarks\n\nNo benchmark report.\n' };
	}
	const rows = [];
	for (const file of testResults) {
		const fileName = String(file?.name ?? '').replace(`${process.cwd()}/`, '');
		for (const test of file?.assertionResults ?? []) {
			for (const bench of test?.benchmarks ?? []) {
				for (const task of bench?.tasks ?? []) {
					const hz = task?.throughput?.mean;
					const mean = task?.latency?.mean;
					const rme = task?.latency?.rme;
					if (!isCount(hz) || !isCount(mean) || !isCount(rme)) continue;
					rows.push(
						`| \`${fileName}\` | ${bench.name} | ${task.name} | ${Math.round(hz).toLocaleString('en-US')} | ${mean.toFixed(4)} | ±${rme.toFixed(2)}% |`
					);
				}
			}
		}
	}
	const sha = process.env.GITHUB_SHA ? ` at \`${process.env.GITHUB_SHA.slice(0, 7)}\`` : '';
	const markdown = [
		'# Benchmarks',
		'',
		`\`npm run bench\` on a GitHub-hosted runner${sha}. Runner speed varies: compare rows within one run, not across runs.`,
		'',
		'| File | Benchmark | Task | ops/s | mean (ms) | margin |',
		'| --- | --- | --- | ---: | ---: | ---: |',
		...rows,
		''
	].join('\n');
	const color = passed === total ? 'brightgreen' : 'red';
	return { json: badge('benchmarks', `${passed}/${total} passed`, color), markdown };
}

mkdirSync(outDir, { recursive: true });
const bench = benchmarks();
const files = {
	'tests.json': testsBadge(),
	'coverage.json': coverageBadge(),
	'benchmarks.json': bench.json
};
for (const [name, content] of Object.entries(files)) {
	writeFileSync(join(outDir, name), `${JSON.stringify(content, null, '\t')}\n`);
	console.log(`${name}: ${content.label} ${content.message}`);
}
writeFileSync(join(outDir, 'benchmarks.md'), bench.markdown);
if (process.env.GITHUB_STEP_SUMMARY)
	appendFileSync(process.env.GITHUB_STEP_SUMMARY, bench.markdown);
