import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import type { MessageBoxOptions } from 'electron';

const { root } = await vi.hoisted(async () => {
	const { tempDir, writeCatalog } = await import('../support/fixtures.js');
	const root = tempDir();
	writeCatalog(`${root}/page`);
	process.env.HOME = `${root}/home`;
	return { root };
});
type Handler = (event: unknown, name: unknown, args: unknown) => unknown;
const M = vi.hoisted(() => ({
	openExternal: vi.fn(() => Promise.resolve()),
	openPath: vi.fn<(p: string) => Promise<string>>(() => Promise.resolve('')),
	/** the native file pick-up pop-up */
	pick: vi.fn(() => Promise.resolve({ canceled: true, filePaths: [] as string[] })),
	/** the native question: response 0 is the first button */
	box: vi.fn<(o: MessageBoxOptions) => Promise<{ response: number; checkboxChecked: boolean }>>(
		() => Promise.resolve({ response: 1, checkboxChecked: false })
	),
	fetch: vi.fn<(url: string) => Promise<Response>>(() => Promise.resolve(new Response('{}'))),
	handle: vi.fn<(channel: string, fn: Handler) => void>(),
	launch: vi.fn(() => Promise.resolve()),
	findExe: vi.fn((a: { win: { exe: string } }) => Promise.resolve(`${root}/apps/${a.win.exe}`)),
	findExeAnywhere: vi.fn<(a: unknown) => Promise<string>>(() => Promise.resolve('')),
	isRunning: vi.fn<(exe: string) => Promise<boolean>>(() => Promise.resolve(false)),
	askClose: vi.fn(() => Promise.resolve(false)),
	closeApp: vi.fn(() => Promise.resolve(true)),
	noteOpened: vi.fn(),
	forgetUsage: vi.fn(),
	applyStartup: vi.fn(() => Promise.resolve()),
	applyMenu: vi.fn(() => Promise.resolve())
}));
vi.mock('electron', async () => {
	const stub = (await import('../support/fixtures.js')).electronStub(root);
	return {
		...stub,
		net: { fetch: M.fetch },
		ipcMain: { handle: M.handle },
		dialog: { showMessageBox: M.box, showOpenDialog: M.pick },
		shell: { openExternal: M.openExternal, openPath: M.openPath }
	};
});
vi.mock('../../src/base/index.js', async (load) => ({
	...(await load<typeof import('../../src/base/index.js')>()),
	UI_BUILD: `${root}/page`,
	LNX: true,
	sleep: () => Promise.resolve() // the waits while an app is asked to close
}));
vi.mock('../../src/core/index.js', async (load) => ({
	...(await load<typeof import('../../src/core/index.js')>()),
	// every app counts as installed, none as running, unless a test says otherwise
	findExe: M.findExe,
	findExeAnywhere: M.findExeAnywhere,
	isRunning: M.isRunning,
	noteOpened: M.noteOpened,
	forgetUsage: M.forgetUsage
}));
vi.mock('../../src/platform/index.js', async (load) => {
	const real = await load<typeof import('../../src/platform/index.js')>();
	return { ...real, linux: { ...real.linux, launch: M.launch } };
});
vi.mock('../../src/actions/processes.js', () => ({ askClose: M.askClose, closeApp: M.closeApp }));
vi.mock('../../src/actions/system.js', () => ({
	applyMenu: M.applyMenu,
	applyStartup: M.applyStartup,
	iconPng: () => Promise.resolve(null),
	startMenuShortcut: () => Promise.resolve()
}));

const { loadCatalog, D, saved, logged } = await import('../../src/core/index.js');
const { createRouter, UI_URL } = await import('../../src/base/index.js');
const { calls, registerCalls } = await import('../../src/actions/calls.js');
const call = createRouter(calls);
/** a call's answer, as the page gets it */
const answer = async (name: string, args: unknown): Promise<Record<string, unknown>> =>
	(await call(name, args)) as Record<string, unknown>;
const put = (file: string, text = 'x'): string => {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, text);
	return file;
};

beforeAll(async () => {
	await loadCatalog();
});
beforeEach(() => {
	vi.clearAllMocks();
	D.paths = {};
});
afterAll(async () => {
	await Promise.all([saved(), logged()]);
	fs.rmSync(root, { recursive: true, force: true });
});

test('only the table’s own calls are reachable', async () => {
	for (const name of ['constructor', '__proto__', 'toString', 'nope', 5])
		expect(await call(name, {})).toEqual({ error: 'Not found' });
});

describe('registerCalls', () => {
	const handler = (): Handler => {
		registerCalls();
		const [channel, fn] = M.handle.mock.calls[0] ?? [];
		expect(channel).toBe('hub');
		if (!fn) throw new Error('no handler registered');
		return fn;
	};
	test('a call from the built page is answered', async () => {
		const fn = handler();
		expect(
			await fn({ senderFrame: { url: `${UI_URL}#/settings` } }, 'link', {
				url: 'https://x.example/'
			})
		).toEqual({});
		expect(M.openExternal).toHaveBeenCalledWith('https://x.example/');
	});
	test('a call from any other frame is refused before it reaches the table', async () => {
		const fn = handler();
		for (const senderFrame of [
			{ url: 'https://evil.example/' },
			{ url: 'file:///tmp/index.html' },
			null
		])
			expect(await fn({ senderFrame }, 'link', { url: 'https://x.example/' })).toEqual({
				error: 'Not allowed'
			});
		expect(M.openExternal).not.toHaveBeenCalled();
	});
});

describe('open', () => {
	test('an installed app is started and its open is noted under its catalog key', async () => {
		expect(await call('open', { key: 'timer' })).toEqual({});
		expect(M.launch).toHaveBeenCalledWith(`${root}/apps/aGoldenTimer.AppImage`);
		expect(M.noteOpened).toHaveBeenCalledWith('timer');
	});
	test('an app that is already open is knocked on (--hidden), so it shows its own window', async () => {
		M.isRunning.mockResolvedValueOnce(true);
		expect(await call('open', { key: 'timer' })).toEqual({ front: true });
		expect(M.launch).toHaveBeenCalledWith(`${root}/apps/aGoldenTimer.AppImage`, ['--hidden']);
	});
	test('a key that is not in the catalog is refused before anything is noted', async () => {
		for (const key of ['__proto__', 'constructor', '', 'nope', 7]) {
			const r = await answer('open', { key });
			expect(r['error']).toContain("isn't installed");
		}
		expect(M.noteOpened).not.toHaveBeenCalled();
		expect(M.launch).not.toHaveBeenCalled();
	});
	test('an app in the catalog that is not found here is refused too', async () => {
		M.findExe.mockResolvedValueOnce('');
		expect(await call('open', { key: 'timer' })).toEqual({
			error: "It isn't installed on this computer."
		});
		expect(M.noteOpened).not.toHaveBeenCalled();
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

describe('changes', () => {
	const commits = (...messages: unknown[]): Response =>
		new Response(JSON.stringify({ commits: messages.map((message) => ({ commit: { message } })) }));
	test('what the page sends can only name a repo and two versions: nothing else gets into the URL', async () => {
		await call('changes', { repo: 'timer-public', from: '1.2.0"/&', to: '1.3.0/../' });
		expect(M.fetch.mock.calls[0]?.[0]).toBe(
			'https://api.github.com/repos/SirGoldenTaco/timer-public/compare/v1.2.0...v1.3.0..'
		);
	});
	test('a repo with its owner is asked there', async () => {
		await call('changes', { repo: 'viilima/agoldenhub-public', from: '1', to: '2' });
		expect(M.fetch.mock.calls[0]?.[0]).toBe(
			'https://api.github.com/repos/viilima/agoldenhub-public/compare/v1...v2'
		);
	});
	test('a repo that would change the URL path is refused', async () => {
		expect(await call('changes', { repo: 'timer-public/../../x', from: '1', to: '2' })).toEqual({
			error: 'That is not a GitHub repo.'
		});
		expect(M.fetch).not.toHaveBeenCalled();
	});
	test('gives each commit’s message without its trailers, and leaves merges out', async () => {
		M.fetch.mockResolvedValueOnce(
			commits(
				'Fix the timer\n\nCo-Authored-By: Someone <x@y>',
				'Merge branch main',
				'Add sounds\nClaude-Session: abc',
				'  Tidy  '
			)
		);
		expect(await call('changes', { repo: 'timer-public', from: '1.0', to: '1.1' })).toEqual({
			commits: ['Fix the timer', 'Add sounds', 'Tidy']
		});
	});
	test("GitHub's answer is not trusted: odd commits are skipped, a non-list is no commits", async () => {
		M.fetch.mockResolvedValueOnce(
			new Response(
				JSON.stringify({ commits: [null, 5, { commit: { message: 7 } }, { commit: null }] })
			)
		);
		expect(await call('changes', { repo: 'r', from: '1', to: '2' })).toEqual({ commits: [] });
		M.fetch.mockResolvedValueOnce(new Response(JSON.stringify({ commits: 'many' })));
		expect(await call('changes', { repo: 'r', from: '1', to: '2' })).toEqual({ commits: [] });
		M.fetch.mockResolvedValueOnce(new Response('[1,2]'));
		expect(await call('changes', { repo: 'r', from: '1', to: '2' })).toEqual({ commits: [] });
	});
	test('only the newest 80 are given', async () => {
		M.fetch.mockResolvedValueOnce(commits(...Array.from({ length: 100 }, (_v, i) => `c${i}`)));
		const r = (await call('changes', { repo: 'r', from: '1', to: '2' })) as { commits: string[] };
		expect(r.commits).toHaveLength(80);
		expect(r.commits[0]).toBe('c20');
		expect(r.commits.at(-1)).toBe('c99');
	});
	test('a refused answer becomes the error the page shows', async () => {
		M.fetch.mockResolvedValueOnce(new Response('', { status: 404 }));
		expect(await call('changes', { repo: 'r', from: '1', to: '2' })).toEqual({
			error: 'GitHub answered 404'
		});
	});
});

describe('updateLog', () => {
	beforeEach(() => {
		fs.mkdirSync(path.join(root, 'userData'), { recursive: true }); // Electron makes it before the app starts
	});
	test("the page's summary is one line in the log, whatever it sends", async () => {
		await call('updateLog', { clear: true });
		expect(await call('updateLog', { note: 'two\r\nlines\n\nhere' })).toBe(true);
		const log = (await call('updateLog', {})) as string;
		expect(log.split('\n').filter(Boolean)).toEqual([
			expect.stringMatching(/ {2}summary: two lines here$/)
		]);
	});
	test('a summary is cut at 2000 characters; clear empties the log', async () => {
		await call('updateLog', { note: 'y'.repeat(5000) });
		const log = (await call('updateLog', {})) as string;
		const summary = log.split('\n').find((l) => l.includes('summary: y'));
		expect(summary?.split('summary: ')[1]?.length).toBe(2000);
		expect(await call('updateLog', { clear: true })).toBe('');
		expect(await call('updateLog', {})).toBe('');
	});
});

describe('stop and forceClose', () => {
	test.each(['stop', 'forceClose'])(
		'%s: aGoldenHub itself or an unknown key is refused',
		async (name) => {
			for (const key of ['hub', 'nope', '__proto__', 'winonly']) {
				const r = await answer(name, { key });
				expect(r['error']).toMatch(/^That can't be (stopped|force closed) from here\.$/);
			}
			expect(M.closeApp).not.toHaveBeenCalled();
			expect(M.askClose).not.toHaveBeenCalled();
		}
	);
	test.each(['stop', 'forceClose'])(
		'%s: an app that is not running is left alone',
		async (name) => {
			expect(await call(name, { key: 'timer' })).toEqual({ note: "aGoldenTimer isn't running." });
			expect(M.box).not.toHaveBeenCalled();
		}
	);
	test('stop: an app that closes when asked is never force closed', async () => {
		M.isRunning.mockResolvedValueOnce(true).mockResolvedValueOnce(true);
		expect(await call('stop', { key: 'timer' })).toEqual({ note: 'aGoldenTimer was stopped.' });
		expect(M.askClose).toHaveBeenCalledWith('aGoldenTimer.AppImage');
		expect(M.box).not.toHaveBeenCalled();
		expect(M.closeApp).not.toHaveBeenCalled();
	});
	test('stop: still running after 6 s asks first, and "Leave it running" leaves it', async () => {
		M.isRunning.mockResolvedValue(true);
		try {
			expect(await call('stop', { key: 'timer' })).toEqual({
				cancelled: true,
				note: 'aGoldenTimer is still running.'
			});
			expect(M.box.mock.calls[0]?.[0].buttons).toEqual(['Force close', 'Leave it running']);
			expect(M.closeApp).not.toHaveBeenCalled();
		} finally {
			M.isRunning.mockResolvedValue(false);
		}
	});
	test('forceClose: only after "Force close" in the native dialog', async () => {
		M.isRunning.mockResolvedValue(true);
		try {
			expect(await call('forceClose', { key: 'timer' })).toEqual({ cancelled: true });
			expect(M.closeApp).not.toHaveBeenCalled();
			M.box.mockResolvedValueOnce({ response: 0, checkboxChecked: false });
			expect(await call('forceClose', { key: 'timer' })).toEqual({
				note: 'aGoldenTimer was force closed.'
			});
			expect(M.closeApp).toHaveBeenCalledWith('aGoldenTimer.AppImage');
			M.box.mockResolvedValueOnce({ response: 0, checkboxChecked: false });
			M.closeApp.mockResolvedValueOnce(false);
			expect(await call('forceClose', { key: 'timer' })).toEqual({
				note: "Linux couldn't close aGoldenTimer (it may need admin)."
			});
		} finally {
			M.isRunning.mockResolvedValue(false);
		}
	});
});

describe('locate', () => {
	const picked = (file: string): void => {
		M.pick.mockResolvedValueOnce({ canceled: false, filePaths: [file] });
	};
	test('a key not in the catalog opens no pop-up', async () => {
		expect(await call('locate', { key: 'nope' })).toEqual({});
		expect(M.pick).not.toHaveBeenCalled();
	});
	test('closing the pop-up saves nothing', async () => {
		expect(await call('locate', { key: 'timer' })).toEqual({});
		expect(D.paths).toEqual({});
	});
	test("the app's own file is used without asking", async () => {
		picked('/x/AGOLDENTIMER.appimage');
		expect(await call('locate', { key: 'timer' })).toEqual({});
		expect(M.box).not.toHaveBeenCalled();
		expect(D.paths['timer']).toBe('/x/AGOLDENTIMER.appimage');
	});
	test('a file under another name is used only after "Use it anyway" (Open runs it, Uninstall deletes it)', async () => {
		picked('/home/me/.bashrc');
		expect(await call('locate', { key: 'timer' })).toEqual({ cancelled: true });
		expect(D.paths).toEqual({});
		expect(M.box.mock.calls[0]?.[0].message).toBe(
			".bashrc isn't aGoldenTimer.AppImage. Use it for aGoldenTimer anyway?"
		);
		picked('/x/Timer-renamed.AppImage');
		M.box.mockResolvedValueOnce({ response: 0, checkboxChecked: false });
		await call('locate', { key: 'timer' });
		expect(D.paths['timer']).toBe('/x/Timer-renamed.AppImage');
	});
});

describe('folder', () => {
	const appDir = path.join(root, 'located');
	const exe = path.join(appDir, 'aGoldenTimer.AppImage');
	beforeEach(() => {
		fs.rmSync(appDir, { recursive: true, force: true });
		fs.rmSync(path.join(root, 'appData'), { recursive: true, force: true });
		M.findExeAnywhere.mockResolvedValue(exe);
	});
	test('a key not in the catalog does nothing; an app not found says so', async () => {
		expect(await call('folder', { key: 'nope' })).toEqual({});
		M.findExeAnywhere.mockResolvedValueOnce('');
		expect(await call('folder', { key: 'timer' })).toEqual({
			error: "aGoldenTimer isn't installed here."
		});
		expect(M.openPath).not.toHaveBeenCalled();
	});
	test('Open folder opens the folder the app is in', async () => {
		expect(await call('folder', { key: 'timer' })).toEqual({});
		expect(M.openPath).toHaveBeenCalledWith(appDir);
	});
	test('Files: the folder chosen in the app’s own settings wins over a Files folder beside it', async () => {
		fs.mkdirSync(path.join(appDir, 'Files'), { recursive: true });
		expect(await call('folder', { key: 'timer', kind: 'files' })).toEqual({});
		expect(M.openPath).toHaveBeenLastCalledWith(path.join(appDir, 'Files'));
		const chosen = path.join(root, 'my-files');
		fs.mkdirSync(chosen, { recursive: true });
		put(
			path.join(root, 'appData', 'aGoldenTimer', 'savedir.json'),
			JSON.stringify({ dir: chosen })
		);
		await call('folder', { key: 'timer', kind: 'files' });
		expect(M.openPath).toHaveBeenLastCalledWith(chosen);
	});
	test('Files: a folder chosen in an app that keeps its settings in ~/aGolden/<name>/Settings is found, before an older savedir.json', async () => {
		const chosen = path.join(root, 'picked-now');
		const older = path.join(root, 'picked-before');
		fs.mkdirSync(chosen, { recursive: true });
		fs.mkdirSync(older, { recursive: true });
		put(path.join(root, 'appData', 'aGoldenTimer', 'savedir.json'), JSON.stringify({ dir: older }));
		put(
			path.join(root, 'home', 'aGolden', 'aGoldenTimer', 'Settings', 'savedir.json'),
			JSON.stringify({ dir: chosen })
		);
		await call('folder', { key: 'timer', kind: 'files' });
		expect(M.openPath).toHaveBeenLastCalledWith(chosen);
		fs.rmSync(path.join(root, 'home', 'aGolden', 'aGoldenTimer', 'Settings', 'savedir.json'));
	});
	test('Files: a savedir.json that is broken or names no folder is passed over', async () => {
		put(path.join(root, 'appData', 'aGoldenTimer', 'savedir.json'), '{broken');
		put(path.join(root, 'appData', 'aGoldenTimer', 'savedir.json'), JSON.stringify({ dir: 7 }));
		expect(await call('folder', { key: 'timer', kind: 'files' })).toEqual({
			note: "aGoldenTimer hasn't saved any files yet."
		});
		expect(M.openPath).not.toHaveBeenCalled();
	});
	test("an error from the system's file manager reaches the page", async () => {
		M.openPath.mockResolvedValueOnce('Failed to open path');
		expect(await call('folder', { key: 'timer' })).toEqual({ error: 'Failed to open path' });
	});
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
	test('Linux: "Add apps to the app menu" is applied to every entry at once', async () => {
		await call('settings', { menu: true });
		expect(D.menu).toBe(true);
		expect(M.applyMenu).toHaveBeenCalledOnce();
		await call('settings', { menu: 'no' });
		expect(D.menu).toBe(true);
		expect(M.applyMenu).toHaveBeenCalledOnce();
	});
	test('Linux: "Run as administrator" and picking an install folder are Windows-only and ignored', async () => {
		D.installDir = '/kept';
		expect(
			await call('settings', { admin: { key: 'timer', on: true }, installDir: 'pick' })
		).toEqual({});
		expect(D.admin?.['timer']).toBeUndefined();
		expect(M.pick).not.toHaveBeenCalled();
		expect(D.installDir).toBe('/kept');
		await call('settings', { installDir: 'default' });
		expect(D.installDir).toBe('');
	});
});
