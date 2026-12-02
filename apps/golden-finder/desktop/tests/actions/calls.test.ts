import path from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import fs from 'node:fs';
import { tempDir } from '../support/fixtures.js';

type Handler = (e: unknown, name: unknown, args: unknown) => unknown;
const M = vi.hoisted(() => ({
	handlers: new Map<string, Handler>(),
	dir: '',
	clipItems: [] as { types: string[]; getType: (t: string) => Promise<unknown> }[],
	clipText: '',
	openExternal: vi.fn(() => Promise.resolve()),
	showItemInFolder: vi.fn(),
	openPath: vi.fn(() => Promise.resolve('')),
	writeText: vi.fn(() => Promise.resolve()),
	BrowserWindow: vi.fn()
}));
vi.mock('electron', () => ({
	app: { getVersion: () => '1.5.0', getAppPath: () => '/nowhere', quit: vi.fn() },
	ipcMain: { handle: (channel: string, fn: Handler) => M.handlers.set(channel, fn) },
	shell: {
		openExternal: M.openExternal,
		showItemInFolder: M.showItemInFolder,
		openPath: M.openPath
	},
	clipboard: {
		read: () => Promise.resolve(M.clipItems),
		readText: () => Promise.resolve(M.clipText),
		writeText: M.writeText
	},
	nativeImage: {
		createFromBuffer: (b: Buffer) => ({
			isEmpty: () => b.length === 0,
			toDataURL: () => `data:image/png;base64,${b.toString('base64')}`
		})
	},
	BrowserWindow: M.BrowserWindow
}));
vi.mock('../../src/platform/index.js', () => ({ filesDir: () => M.dir }));
vi.mock('../../src/actions/update.js', () => ({
	updateCheck: (current: string) => Promise.resolve({ available: false, current }),
	updateInstall: () => Promise.resolve({})
}));

const { calls, registerCalls } = await import('../../src/actions/calls.js');
const { createRouter } = await import('@agoldenhub/desktop-kit/base');
const call = createRouter(calls);

const root = tempDir();
beforeEach(() => {
	vi.clearAllMocks();
	M.dir = path.join(root, 'Files');
	M.clipItems = [];
	M.clipText = '';
});
afterEach(() => {
	vi.unstubAllGlobals();
});
afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});

describe('info', () => {
	test('version, system and that a saved file can be shown', async () => {
		expect(await call('info', {})).toEqual({
			version: '1.5.0',
			platform: process.platform === 'linux' ? 'linux' : 'windows',
			canShow: true
		});
	});
});

describe('updates', () => {
	test('updateCheck asks with this version', async () => {
		expect(await call('updateCheck', {})).toEqual({ available: false, current: '1.5.0' });
	});
});

describe('arguments that are wrong are refused', () => {
	test('grab: no address, or not a string', async () => {
		const fetch = vi.fn();
		vi.stubGlobal('fetch', fetch);
		expect(await call('grab', {})).toEqual({ ok: false, error: 'bad-url' });
		expect(await call('grab', { url: 42 })).toEqual({ ok: false, error: 'bad-url' });
		expect(await call('grab', { url: 'http://127.0.0.1/' })).toEqual({
			ok: false,
			error: 'bad-url'
		});
		expect(fetch).not.toHaveBeenCalled();
	});
	test('grab: numbers that are not numbers are ignored (the defaults apply)', async () => {
		vi.stubGlobal('fetch', () => Promise.resolve(new Response(new Uint8Array(3))));
		expect(
			await call('grab', { url: 'https://example.com/a.jpg', max: '1', timeout: 'x', cut: 'yes' })
		).toMatchObject({ ok: true });
	});
	test('engineSearch: a bad engine id or job, before any window', async () => {
		expect(await call('engineSearch', { engine: 'Bing!', url: 'https://bing.com/' })).toEqual({
			ok: false,
			error: 'bad-job'
		});
		expect(await call('engineSearch', { engine: 'bing' })).toEqual({ ok: false, error: 'bad-job' });
		expect(await call('engineSearch', { engine: 'bing', url: 'http://localhost/' })).toEqual({
			ok: false,
			error: 'bad-url'
		});
		expect(M.BrowserWindow).not.toHaveBeenCalled();
	});
	test('engineShow: an engine without a window', async () => {
		expect(await call('engineShow', { engine: 'bing' })).toEqual({ shown: false });
		expect(await call('engineShow', { engine: { x: 1 } })).toEqual({ shown: false });
	});
	test('engineClose: nothing open, nothing to do', async () => {
		expect(await call('engineClose', {})).toEqual({});
	});
	test('openUrl: only public http(s)', async () => {
		for (const url of ['file:///etc/passwd', 'http://192.168.1.1/', 'javascript:alert(1)', 7])
			expect(await call('openUrl', { url })).toEqual({ error: 'bad-url' });
		expect(M.openExternal).not.toHaveBeenCalled();
		expect(await call('openUrl', { url: 'https://example.com/' })).toEqual({});
		expect(M.openExternal).toHaveBeenCalledWith('https://example.com/');
	});
	test('saveData: bytes must be a Uint8Array', async () => {
		for (const bytes of ['AAAA', [1, 2], { 0: 1 }, null])
			expect(await call('saveData', { bytes, name: 'a.jpg' })).toEqual({ error: 'write' });
		expect(fs.existsSync(M.dir)).toBe(false);
		expect(await call('saveData', { bytes: new Uint8Array([1]), name: 'a.jpg' })).toEqual({
			path: path.join(M.dir, 'a.jpg'),
			name: 'a.jpg'
		});
	});
	test('saveUrl: a private address', async () => {
		expect(await call('saveUrl', { url: 'http://10.0.0.1/a.jpg', name: 'a.jpg' })).toEqual({
			error: 'bad-url'
		});
	});
	test('showPath: only a file inside the files folder', async () => {
		for (const p of [
			path.join(root, 'Files2', 'a.jpg'),
			path.join(M.dir, '..', 'a.jpg'),
			M.dir,
			'/etc/passwd',
			'',
			3
		])
			expect(await call('showPath', { path: p })).toEqual({ error: 'bad-path' });
		expect(M.showItemInFolder).not.toHaveBeenCalled();
		const inside = path.join(M.dir, 'a.jpg');
		expect(await call('showPath', { path: inside })).toEqual({});
		expect(M.showItemInFolder).toHaveBeenCalledWith(inside);
	});
	test('copyText: anything but a string copies nothing', async () => {
		expect(await call('copyText', { text: { a: 1 } })).toEqual({});
		expect(M.writeText).toHaveBeenCalledWith('');
	});
});

describe('the files folder and the clipboard', () => {
	test('openFolder makes the folder and opens it', async () => {
		expect(await call('openFolder', {})).toEqual({});
		expect(fs.existsSync(M.dir)).toBe(true);
		expect(M.openPath).toHaveBeenCalledWith(M.dir);
	});
	test('clip: a picture as a PNG data URL', async () => {
		M.clipItems = [
			{ types: ['image/png'], getType: () => Promise.resolve(new Blob([new Uint8Array([1, 2])])) }
		];
		expect(await call('clip', {})).toEqual({ image: 'data:image/png;base64,AQI=' });
	});
	test('clip: no picture, the text', async () => {
		M.clipItems = [{ types: ['text/plain'], getType: () => Promise.resolve(new Blob(['x'])) }];
		M.clipText = 'https://example.com/a.jpg';
		expect(await call('clip', {})).toEqual({ text: 'https://example.com/a.jpg' });
	});
	test('clip: unreadable, {}', async () => {
		M.clipItems = [{ types: ['image/png'], getType: () => Promise.reject(new Error('gone')) }];
		expect(await call('clip', {})).toEqual({});
	});
});

describe('the hub channel', () => {
	test('a sender that is not the page gets nothing', async () => {
		registerCalls();
		const handler = M.handlers.get('hub');
		expect(handler).toBeDefined();
		const stranger = { senderFrame: { url: 'https://example.com/' }, sender: {} };
		expect(await handler?.(stranger, 'info', {})).toBeNull();
	});
});
