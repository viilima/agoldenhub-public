import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const load = async () => (await import('#lib/report.js')).report;
const hostCall = vi.fn<(name: string, args: Record<string, unknown>) => Promise<unknown>>(() =>
	Promise.resolve({})
);
/** the texts that reached the host's log, once the queued calls ran */
async function logged(): Promise<unknown[]> {
	await vi.waitFor(() => Promise.resolve());
	await new Promise((resolve) => setTimeout(resolve, 0));
	return hostCall.mock.calls.filter(([name]) => name === 'log').map(([, args]) => args.text);
}

beforeEach(() => {
	vi.resetModules();
	hostCall.mockClear();
	window.HUBW = { call: hostCall };
	vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
	delete window.HUBW;
	vi.restoreAllMocks();
});

test('sends where, what and the line it was thrown at to the host’s log call', async () => {
	const report = await load();
	report('Apps tab', new Error('boom'));
	const [text] = await logged();
	expect(text).toMatch(/^Apps tab: boom \(at .+\)$/);
});

test('a value that is no Error is sent as text', async () => {
	(await load())('promise', 'offline');
	expect(await logged()).toEqual(['promise: offline']);
});

test('the same error goes once, and 20 at most in all', async () => {
	const report = await load();
	for (let index = 0; index < 3; index++) report('timer', 'same');
	for (let index = 0; index < 30; index++) report('timer', `n${index}`);
	const texts = await logged();
	expect(texts.filter((text) => text === 'timer: same')).toHaveLength(1);
	expect(texts).toHaveLength(20);
});

test('never throws: no host, a host that throws, an error that can’t be turned into text', async () => {
	const report = await load();
	delete window.HUBW;
	expect(() => {
		report('render', new Error('no host'));
	}).not.toThrow();
	window.HUBW = {
		call: () => {
			throw new Error('bridge gone');
		}
	};
	expect(() => {
		report('render', new Error('host throws'));
	}).not.toThrow();
	const unprintable = {
		[Symbol.toPrimitive]: () => {
			throw new Error('no');
		}
	};
	expect(() => {
		report('render', unprintable);
	}).not.toThrow();
	await new Promise((resolve) => setTimeout(resolve, 0));
});
