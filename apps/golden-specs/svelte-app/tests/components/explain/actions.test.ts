import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { pc } from '../../support/reports.js';

beforeEach(() => {
	vi.resetModules();
	localStorage.clear();
});
afterEach(() => {
	delete window.HUBW;
	vi.unstubAllGlobals();
});

/** a desktop host whose vault holds `key` and whose httpPost answers `status` with `body` */
function host(key: string, status: number, body: unknown) {
	const call = vi.fn<(name: string, args?: Record<string, unknown>) => Promise<unknown>>((name) =>
		Promise.resolve(
			name === 'vaultGet'
				? { value: key }
				: name === 'httpPost'
					? { status, body: JSON.stringify(body) }
					: {}
		)
	);
	window.HUBW = { call };
	return call;
}

const load = async () => ({
	...(await import('#lib/components/explain/actions.js')),
	explain: (await import('#lib/components/explain/explain.svelte.js')).explain,
	report: (await import('#lib/components/report/index.js')).report
});

const answer = (text: string) => ({ content: [{ type: 'text', text }] });

test("Claude's answer becomes blocks to draw", async () => {
	const call = host('sk-ant-x', 200, answer('A **fast** PC.\n- big GPU\n- lots of RAM'));
	const { explainReport, explain, report } = await load();
	report.report = pc;
	await explainReport();
	expect(explain.status).toEqual({
		kind: 'answer',
		blocks: [
			{
				kind: 'p',
				parts: [
					{ bold: false, text: 'A ' },
					{ bold: true, text: 'fast' },
					{ bold: false, text: ' PC.' }
				]
			},
			{
				kind: 'ul',
				items: [[{ bold: false, text: 'big GPU' }], [{ bold: false, text: 'lots of RAM' }]]
			}
		]
	});
	const post = call.mock.calls.find(([name]) => name === 'httpPost')?.[1];
	expect(post?.url).toBe('https://api.anthropic.com/v1/messages');
	const sent: unknown = JSON.parse(String(post?.body));
	expect(sent).toMatchObject({ model: 'claude-sonnet-5-5', max_tokens: 1500 });
	expect(JSON.stringify(sent)).toContain('L3 cache: 128 MB');
});

test('a key the API refuses (401) says so', async () => {
	host('sk-ant-x', 401, { error: { message: 'invalid x-api-key' } });
	const { explainReport, explain, report } = await load();
	report.report = pc;
	await explainReport();
	expect(explain.status).toEqual({
		kind: 'failed',
		why: "That Claude API key isn't accepted. Check it in Settings → Claude."
	});
});

test("another status gives the API's own reason, or the status", async () => {
	host('sk-ant-x', 500, { error: { message: 'Overloaded inside' } });
	const first = await load();
	first.report.report = pc;
	await first.explainReport();
	expect(first.explain.status).toEqual({ kind: 'failed', why: 'Overloaded inside' });
	host('sk-ant-x', 418, null);
	await first.explainReport();
	expect(first.explain.status).toEqual({ kind: 'failed', why: "Claude couldn't answer (418)." });
});

test('an empty answer is unreadable', async () => {
	host('sk-ant-x', 200, answer('  '));
	const { explainReport, explain, report } = await load();
	report.report = pc;
	await explainReport();
	expect(explain.status).toEqual({
		kind: 'failed',
		why: "Claude's answer couldn't be read. Try again."
	});
});

test('no key: nothing is sent, a line says where to add one', async () => {
	const call = host('', 200, answer('x'));
	const { explainReport, explain, report } = await load();
	report.report = pc;
	await explainReport();
	expect(explain.status).toEqual({ kind: 'needKey' });
	expect(call).not.toHaveBeenCalledWith('httpPost', expect.anything());
});

test('no report yet: wait for the scan', async () => {
	const call = host('sk-ant-x', 200, answer('x'));
	const { explainReport, explain } = await load();
	await explainReport();
	expect(explain.status).toEqual({ kind: 'waitScan' });
	expect(call).not.toHaveBeenCalled();
});

test('a question on its way is not asked twice', async () => {
	const call = host('sk-ant-x', 200, answer('x'));
	const { explainReport, explain, report } = await load();
	report.report = pc;
	explain.status = { kind: 'reading' };
	await explainReport();
	expect(call).not.toHaveBeenCalled();
});

test('in a plain browser the page sends the request itself, with the plain key', async () => {
	localStorage.setItem('agc.key', 'sk-ant-plain');
	const fetch = vi.fn(() => Promise.resolve(new Response(JSON.stringify(answer('Fine.')))));
	vi.stubGlobal('fetch', fetch);
	const { explainReport, explain, report } = await load();
	report.report = pc;
	await explainReport();
	expect(explain.status).toEqual({
		kind: 'answer',
		blocks: [{ kind: 'p', parts: [{ bold: false, text: 'Fine.' }] }]
	});
	expect(fetch).toHaveBeenCalledOnce();
});
