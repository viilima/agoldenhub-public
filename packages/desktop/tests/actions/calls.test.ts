import fs from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const { tempDir, writeCatalog } = await import('../support/fixtures.js');
	const root = tempDir();
	writeCatalog(`${root}/page`);
	process.env.HOME = `${root}/home`;
	return { root };
});
const M = vi.hoisted(() => ({
	openExternal: vi.fn(() => Promise.resolve()),
	launch: vi.fn(() => Promise.resolve()),
	noteOpened: vi.fn(),
	forgetUsage: vi.fn(),
	applyStartup: vi.fn(() => Promise.resolve())
}));
vi.mock('electron', async () => {
	const stub = (await import('../support/fixtures.js')).electronStub(root);
	return { ...stub, ipcMain: { handle: () => {} }, shell: { openExternal: M.openExternal } };
});
vi.mock('../../src/base/index.js', async (load) => ({
	...(await load<typeof import('../../src/base/index.js')>()),
	UI_BUILD: `${root}/page`,
	LNX: true
}));
vi.mock('../../src/core/index.js', async (load) => ({
	...(await load<typeof import('../../src/core/index.js')>()),
	// every app counts as installed, none as running
	findExe: (a: { win: { exe: string } }) => Promise.resolve(`${root}/apps/${a.win.exe}`),
	isRunning: () => Promise.resolve(false),
	noteOpened: M.noteOpened,
	forgetUsage: M.forgetUsage
}));
vi.mock('../../src/platform/index.js', async (load) => {
	const real = await load<typeof import('../../src/platform/index.js')>();
	return { ...real, linux: { ...real.linux, launch: M.launch } };
});
vi.mock('../../src/actions/system.js', () => ({
	applyMenu: () => Promise.resolve(),
	applyStartup: M.applyStartup,
	iconPng: () => Promise.resolve(''),
	startMenuShortcut: () => Promise.resolve()
}));

const { loadCatalog, D, saved } = await import('../../src/core/index.js');
const { createRouter } = await import('../../src/base/index.js');
const { calls } = await import('../../src/actions/calls.js');
const call = createRouter(calls);

beforeAll(async () => {
	await loadCatalog();
});
beforeEach(() => {
	vi.clearAllMocks();
});
afterAll(async () => {
	await saved();
	fs.rmSync(root, { recursive: true, force: true });
});

test('only the table’s own calls are reachable', async () => {
	for (const name of ['constructor', '__proto__', 'toString', 'nope', 5])
		expect(await call(name, {})).toEqual({ error: 'Not found' });
});

describe('open', () => {
	test('an installed app is started and its open is noted under its catalog key', async () => {
		expect(await call('open', { key: 'timer' })).toEqual({});
		expect(M.launch).toHaveBeenCalledWith(`${root}/apps/aGoldenTimer.AppImage`);
		expect(M.noteOpened).toHaveBeenCalledWith('timer');
	});
	test('a key that is not in the catalog is refused before anything is noted', async () => {
		for (const key of ['__proto__', 'constructor', '', 'nope', 7]) {
			const r = (await call('open', { key })) as { error?: string };
			expect(r.error).toContain("isn't installed");
		}
		expect(M.noteOpened).not.toHaveBeenCalled();
		expect(M.launch).not.toHaveBeenCalled();
	});
});

test('log: a page error becomes one line of the update log', async () => {
	fs.mkdirSync(`${root}/userData`, { recursive: true });
	expect(await call('log', { text: 'boom\nat AppCard.svelte:12' })).toEqual({});
	await call('log', { text: 42 });
	const lines = String(await call('updateLog', {}))
		.split('\n')
		.filter((line) => line.includes('page error'));
	expect(lines).toHaveLength(1);
	expect(lines[0]).toMatch(/page error: boom at AppCard\.svelte:12$/);
});

describe('claude', () => {
	test('claudeKey never hands the key back, only whether there is one', async () => {
		expect(await call('claudeKey', {})).toEqual({ has: false });
	});

	test('claude refuses a missing or oversized request before anything is read', async () => {
		expect(await call('claude', {})).toEqual({ error: 'Nothing to ask Claude.' });
		expect(await call('claude', { request: { text: 'x'.repeat(200001) } })).toEqual({
			error: 'That request is too long.'
		});
	});
});

test('link: only http(s) goes to the browser', async () => {
	await call('link', { url: 'https://example.com/' });
	await call('link', { url: 'file:///etc/passwd' });
	await call('link', { url: 'javascript:alert(1)' });
	await call('link', { url: 42 });
	expect(M.openExternal).toHaveBeenCalledTimes(1);
	expect(M.openExternal).toHaveBeenCalledWith('https://example.com/');
});

describe('settings', () => {
	test('a switch changes only for a real true or false', async () => {
		D.notify = false;
		D.startup = false;
		D.useTrack = true;
		await call('settings', { notify: 'false', startup: 1, useTrack: 'false' });
		expect(D.notify).toBe(false);
		expect(D.startup).toBe(false);
		expect(D.useTrack).toBe(true);
		expect(M.applyStartup).not.toHaveBeenCalled();
		expect(M.forgetUsage).not.toHaveBeenCalled();
	});
	test('true and false are applied, with what each switch sets off', async () => {
		D.useTrack = true;
		await call('settings', { notify: true, startup: true, useTrack: false });
		expect(D.notify).toBe(true);
		expect(D.startup).toBe(true);
		expect(D.useTrack).toBe(false);
		expect(M.applyStartup).toHaveBeenCalledOnce();
		expect(M.forgetUsage).toHaveBeenCalledOnce();
	});
});

test('changes refuses a repo that is not in the catalog', async () => {
	const r = (await call('changes', { repo: 'someone-else', from: '1', to: '2' })) as {
		error?: string;
	};
	expect(r.error).toMatch(/repository/);
});
