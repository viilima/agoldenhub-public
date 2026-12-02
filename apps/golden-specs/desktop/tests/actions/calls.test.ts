import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	return { root: tempDir() };
});
type Handler = (e: unknown, name: unknown, args: unknown) => unknown;
const M = vi.hoisted(() => ({
	handlers: new Map<string, Handler>(),
	openDialog: vi.fn<(...a: unknown[]) => Promise<{ canceled: boolean; filePaths: string[] }>>(),
	messageBox: vi.fn<(...a: unknown[]) => Promise<{ response: number }>>(),
	openPath: vi.fn<(p: string) => Promise<string>>(() => Promise.resolve('')),
	showItemInFolder: vi.fn(),
	collect: vi.fn(() => Promise.resolve({ device: { name: 'pc' }, sections: [] })),
	vaultGet: vi.fn((key: string) => Promise.resolve(`v:${key}`)),
	vaultSet: vi.fn(() => Promise.resolve(true))
}));
vi.mock('electron', () => ({
	app: {
		getVersion: () => '1.6.0',
		getAppPath: () => root,
		getPath: () => path.join(root, 'nowhere'),
		getName: () => 'aGoldenSpecs'
	},
	BrowserWindow: { getFocusedWindow: () => null },
	dialog: { showOpenDialog: M.openDialog, showMessageBox: M.messageBox },
	shell: { openPath: M.openPath, showItemInFolder: M.showItemInFolder },
	ipcMain: { handle: (channel: string, fn: Handler) => M.handlers.set(channel, fn) }
}));
// the save folder in temporary folders: Settings, the default Files, one older default
const P = {
	settings: path.join(root, 'Settings'),
	home: path.join(root, 'aGolden', 'aGoldenSpecs', 'Files'),
	old: path.join(root, 'Downloads', 'aGoldenSpecs')
};
vi.mock('../../src/core/savedir.js', async (load) => {
	const real = await load<typeof import('../../src/core/savedir.js')>();
	return {
		...real,
		saveDir: real.createSaveDir({
			settings: () => P.settings,
			home: () => P.home,
			legacy: () => [P.old]
		})
	};
});
vi.mock('../../src/core/collect.js', () => ({ collect: M.collect }));
vi.mock('@agoldenhub/desktop-kit/core', async (load) => ({
	...(await load<typeof import('@agoldenhub/desktop-kit/core')>()),
	vaultGet: M.vaultGet,
	vaultSet: M.vaultSet
}));
vi.mock('../../src/actions/update.js', () => ({
	updateCheck: (current: string) => Promise.resolve({ available: false, current }),
	updateInstall: () => Promise.resolve({})
}));

const { calls, registerCalls } = await import('../../src/actions/calls.js');
const { saveDir } = await import('../../src/core/savedir.js');
const { createRouter } = await import('@agoldenhub/desktop-kit/base');
const call = createRouter(calls);

const b64 = (s: string): string => Buffer.from(s).toString('base64');
const json = (): unknown =>
	JSON.parse(fs.readFileSync(path.join(P.settings, 'savedir.json'), 'utf8'));

afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});
beforeEach(async () => {
	vi.clearAllMocks();
	await saveDir.reset();
	fs.rmSync(P.home, { recursive: true, force: true });
});

describe('info and scan', () => {
	test('info: version, system, show yes, share no', async () => {
		expect(await call('info', {})).toEqual({
			version: '1.6.0',
			platform: process.platform === 'linux' ? 'linux' : 'windows',
			canShow: true,
			canShare: false
		});
	});
	test('two scans at once read the hardware once', async () => {
		const [a, b] = await Promise.all([call('scan', {}), call('scan', {})]);
		expect(a).toEqual({ device: { name: 'pc' }, sections: [] });
		expect(b).toEqual(a);
		expect(M.collect).toHaveBeenCalledTimes(1);
		await call('scan', {});
		expect(M.collect).toHaveBeenCalledTimes(2);
	});
});

describe('saving and opening files', () => {
	test('saveFile writes into the default folder and never overwrites', async () => {
		expect(
			await call('saveFile', { name: 'specs.txt', mime: 'text/plain', b64: b64('one') })
		).toEqual({
			path: path.join(P.home, 'specs.txt'),
			name: 'specs.txt'
		});
		expect(await call('saveFile', { name: 'specs.txt', b64: b64('two') })).toMatchObject({
			name: 'specs (2).txt'
		});
		expect(fs.readFileSync(path.join(P.home, 'specs.txt'), 'utf8')).toBe('one');
	});
	test('saveFile: a name with a folder part stays in the folder; bad arguments still save safely or fail with write', async () => {
		expect(await call('saveFile', { name: '../../x.txt', b64: b64('x') })).toMatchObject({
			path: path.join(P.home, '_.._x.txt')
		});
		expect(await call('saveFile', { name: 5, b64: b64('x') })).toEqual({ error: 'not-allowed' });
		expect(await call('saveFile', { name: 'big.jpg', b64: 'A'.repeat(70 * 1024 * 1024) })).toEqual({
			error: 'write'
		});
	});
	test.each(['a.exe', 'a.jpg.exe', 'a.desktop', 'a.lnk', 'a.sh', 'a.bat', 'noext'])(
		'saveFile: %s is not-allowed (only the report kinds are written)',
		async (name) => {
			expect(await call('saveFile', { name, b64: b64('x') })).toEqual({ error: 'not-allowed' });
			expect(fs.existsSync(path.join(P.home, name))).toBe(false);
		}
	);
	test('saveFile: .JPG and .TXT in any case are the report kinds', async () => {
		expect(await call('saveFile', { name: 'R.JPG', b64: b64('x') })).toMatchObject({
			name: 'R.JPG'
		});
	});
	test('openFile: a file of another kind in the save folder is not opened; showFile still shows it', async () => {
		fs.mkdirSync(P.home, { recursive: true });
		const exe = path.join(P.home, 'tool.exe');
		fs.writeFileSync(exe, 'x');
		expect(await call('openFile', { path: exe })).toEqual({ error: 'not-allowed' });
		expect(M.openPath).not.toHaveBeenCalledWith(exe);
		expect(await call('showFile', { path: exe })).toEqual({});
	});
	test('openFile / showFile: a saved file is opened or shown', async () => {
		const { path: file } = (await call('saveFile', { name: 'r.txt', b64: b64('r') })) as {
			path: string;
		};
		expect(await call('openFile', { path: file })).toEqual({});
		expect(M.openPath).toHaveBeenCalledWith(file);
		expect(await call('showFile', { path: file })).toEqual({});
		expect(M.showItemInFolder).toHaveBeenCalledWith(file);
	});
	test('openFile / showFile: anything outside the save folder is not-allowed', async () => {
		const outside = path.join(root, 'outside.txt');
		fs.writeFileSync(outside, 'x');
		await call('saveFile', { name: 'r.txt', b64: b64('r') });
		for (const p of [
			outside,
			path.join(P.home, '..', '..', '..', 'outside.txt'),
			'r.txt',
			'',
			7,
			P.home
		]) {
			expect(await call('openFile', { path: p })).toEqual({ error: 'not-allowed' });
			expect(await call('showFile', { path: p })).toEqual({ error: 'not-allowed' });
		}
		expect(M.openPath).not.toHaveBeenCalled();
		expect(M.showItemInFolder).not.toHaveBeenCalled();
	});
	test('openFile: the system failing to open it is open', async () => {
		const { path: file } = (await call('saveFile', { name: 'q.txt', b64: b64('q') })) as {
			path: string;
		};
		M.openPath.mockResolvedValueOnce('no app for it');
		expect(await call('openFile', { path: file })).toEqual({ error: 'open' });
	});
	test('openFolder makes the folder and opens it', async () => {
		expect(await call('openFolder', {})).toEqual({});
		expect(fs.statSync(P.home).isDirectory()).toBe(true);
		expect(M.openPath).toHaveBeenCalledWith(P.home);
	});
});

describe('the save folder', () => {
	test('saveDirGet: the default', async () => {
		expect(await call('saveDirGet', {})).toEqual({ dir: P.home, custom: false });
	});
	test('saveDirPick: closing the picker is cancelled, a picker that fails is picker', async () => {
		M.openDialog.mockResolvedValueOnce({ canceled: true, filePaths: [] });
		expect(await call('saveDirPick', {})).toEqual({ cancelled: true });
		M.openDialog.mockRejectedValueOnce(new Error('no'));
		expect(await call('saveDirPick', {})).toEqual({ error: 'picker' });
	});
	test('saveDirPick from the default with files: asked, moved on a yes, kept in savedir.json', async () => {
		await call('saveFile', { name: 'a.txt', b64: b64('a') });
		await call('saveFile', { name: 'b.txt', b64: b64('b') });
		const to = path.join(root, 'picked-yes');
		fs.mkdirSync(to);
		M.openDialog.mockResolvedValueOnce({ canceled: false, filePaths: [to] });
		M.messageBox.mockResolvedValueOnce({ response: 0 });
		expect(await call('saveDirPick', {})).toEqual({ dir: to, custom: true, moved: 2, failed: 0 });
		expect(M.messageBox.mock.calls[0]?.[0]).toMatchObject({
			message: 'Move the 2 files already saved to the new folder?'
		});
		expect(fs.readdirSync(to).sort()).toEqual(['a.txt', 'b.txt']);
		expect(json()).toEqual({ dir: to });
	});
	test('saveDirPick, then "leave them": nothing moves', async () => {
		await call('saveFile', { name: 'a.txt', b64: b64('a') });
		const to = path.join(root, 'picked-no');
		fs.mkdirSync(to);
		M.openDialog.mockResolvedValueOnce({ canceled: false, filePaths: [to] });
		M.messageBox.mockResolvedValueOnce({ response: 1 });
		expect(await call('saveDirPick', {})).toEqual({ dir: to, custom: true, moved: 0, failed: 0 });
		expect(fs.existsSync(path.join(P.home, 'a.txt'))).toBe(true);
	});
	test('from a folder the user picked nothing is asked or moved; saveDirReset goes back to the default', async () => {
		const mine = path.join(root, 'mine-with-other-files');
		fs.mkdirSync(mine);
		fs.writeFileSync(path.join(mine, 'not-ours.doc'), 'x');
		await saveDir.choose(mine);
		const to = path.join(root, 'elsewhere');
		fs.mkdirSync(to);
		M.openDialog.mockResolvedValueOnce({ canceled: false, filePaths: [to] });
		expect(await call('saveDirPick', {})).toEqual({ dir: to, custom: true, moved: 0, failed: 0 });
		expect(await call('saveDirReset', {})).toEqual({
			dir: P.home,
			custom: false,
			moved: 0,
			failed: 0
		});
		expect(M.messageBox).not.toHaveBeenCalled();
		expect(fs.existsSync(path.join(mine, 'not-ours.doc'))).toBe(true);
		expect(json()).toEqual({ dir: '' });
	});
	test('saveDirReset when already on the default: nothing to do', async () => {
		expect(await call('saveDirReset', {})).toEqual({
			dir: P.home,
			custom: false,
			moved: 0,
			failed: 0
		});
	});
});

describe('vault and httpPost', () => {
	test('the Claude key under agc.key', async () => {
		expect(await call('vaultGet', { key: 'agc.key' })).toEqual({ value: 'v:agc.key' });
		expect(await call('vaultSet', { key: 'agc.key', value: 'sk' })).toEqual({ safe: true });
		expect(M.vaultSet).toHaveBeenCalledWith('agc.key', 'sk');
	});
	test('no key: nothing read, nothing written; a failed write is write', async () => {
		expect(await call('vaultGet', { key: 7 })).toEqual({ value: '' });
		expect(await call('vaultSet', { value: 'x' })).toEqual({ error: 'write' });
		M.vaultSet.mockRejectedValueOnce(new Error('EACCES'));
		expect(await call('vaultSet', { key: 'k', value: 'x' })).toEqual({ error: 'write' });
	});
	test('httpPost only to the Claude API', async () => {
		expect(await call('httpPost', { url: 'https://example.com/', headers: {}, body: '' })).toEqual({
			error: 'not-allowed'
		});
	});
});

describe('the hub channel', () => {
	test('answers the page only, and only its own calls', async () => {
		registerCalls();
		const handler = M.handlers.get('hub');
		const page = `file://${root}/page/index.html`;
		expect(await handler?.({ senderFrame: { url: page } }, 'info', {})).toMatchObject({
			canShare: false
		});
		expect(handler?.({ senderFrame: { url: 'https://evil.example/' } }, 'info', {})).toBeNull();
		expect(await handler?.({ senderFrame: { url: page } }, 'constructor', {})).toEqual({
			error: 'Not found'
		});
	});
});
