import fs from 'node:fs';
import path from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	return { root: tempDir() };
});
type Handler = (e: unknown, name: unknown, args: unknown) => unknown;
const M = vi.hoisted(() => ({
	handlers: new Map<string, Handler>(),
	saveDialog: vi.fn<(...a: unknown[]) => Promise<{ canceled: boolean; filePath?: string }>>(),
	showItemInFolder: vi.fn(),
	vaultGet: vi.fn((key: string) => Promise.resolve(`v:${key}`)),
	vaultSet: vi.fn(() => Promise.resolve(true)),
	tellPage: vi.fn(() => Promise.resolve())
}));
vi.mock('electron', () => ({
	app: {
		getVersion: () => '1.6.0',
		getPath: () => path.join(root, 'Music'),
		getAppPath: () => root
	},
	BrowserWindow: { getFocusedWindow: () => null },
	dialog: { showSaveDialog: M.saveDialog },
	shell: { showItemInFolder: M.showItemInFolder },
	ipcMain: { handle: (channel: string, fn: Handler) => M.handlers.set(channel, fn) }
}));
vi.mock('@agoldenhub/desktop-kit/core', async (load) => ({
	...(await load<typeof import('@agoldenhub/desktop-kit/core')>()),
	vaultGet: M.vaultGet,
	vaultSet: M.vaultSet
}));
vi.mock('../../src/core/page.js', async (load) => ({
	...(await load<typeof import('../../src/core/page.js')>()),
	tellPage: M.tellPage
}));
vi.mock('../../src/actions/update.js', () => ({
	updateCheck: (current: string) => Promise.resolve({ available: false, current }),
	updateInstall: () => Promise.resolve({})
}));

const { calls, registerCalls } = await import('../../src/actions/calls.js');
const { createRouter } = await import('@agoldenhub/desktop-kit/base');
const call = createRouter(calls);

afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});
beforeEach(async () => {
	vi.clearAllMocks();
	await call('saveCancel', {});
});

describe('info', () => {
	test('version, system and that a saved file can be shown', async () => {
		expect(await call('info', {})).toEqual({
			version: '1.6.0',
			platform: process.platform === 'linux' ? 'linux' : 'windows',
			canShow: true
		});
	});
});

describe('saving a file', () => {
	test('the dialog opens in Music with the name the page suggests, and the file is written', async () => {
		const file = path.join(root, 'out.mp3');
		M.saveDialog.mockResolvedValueOnce({ canceled: false, filePath: file });
		expect(await call('saveBegin', { name: '../../x/brown.mp3', mime: 'audio/mpeg' })).toEqual({
			path: file
		});
		expect(M.saveDialog.mock.calls[0]?.[0]).toMatchObject({
			defaultPath: path.join(root, 'Music', 'brown.mp3'),
			filters: [{ name: 'MP3 audio', extensions: ['mp3'] }]
		});
		expect(await call('saveAppend', { bytes: new Uint8Array([65, 66]) })).toEqual({});
		expect(await call('saveFlush', { times: 3 })).toEqual({});
		expect(M.tellPage).toHaveBeenCalledWith('saveProgress', 100);
		expect(await call('saveEnd', {})).toEqual({ path: file });
		expect(fs.readFileSync(file, 'utf8')).toBe('ABABAB');
		await call('saveShow', {});
		expect(M.showItemInFolder).toHaveBeenCalledWith(file);
	});
	test('closing the dialog: cancelled; a dialog that fails: picker', async () => {
		M.saveDialog.mockResolvedValueOnce({ canceled: true });
		expect(await call('saveBegin', { name: 'a.wav' })).toEqual({ cancelled: true });
		M.saveDialog.mockRejectedValueOnce(new Error('no'));
		expect(await call('saveBegin', { name: 'a.wav' })).toEqual({ error: 'picker' });
	});
	test('pieces that are not bytes, and a bad count, are refused', async () => {
		M.saveDialog.mockResolvedValueOnce({ canceled: false, filePath: path.join(root, 'b.mp3') });
		await call('saveBegin', { name: 'b.mp3' });
		expect(await call('saveAppend', { bytes: [1, 2] })).toEqual({ error: 'write' });
		for (const times of [0, -1, 1.5, '3', 2_000_000])
			expect(await call('saveFlush', { times })).toEqual({ error: 'write' });
	});
});

describe('claudeKey', () => {
	test('keeps the key (trimmed) in the vault and only says whether there is one', async () => {
		expect(await call('claudeKey', { key: ' sk ' })).toEqual({ has: true, safe: true });
		expect(M.vaultSet).toHaveBeenCalledWith('agn.spkKey', 'sk');
		const answer = await call('claudeKey', {});
		expect(answer).toEqual({ has: true });
		expect(JSON.stringify(answer)).not.toContain('v:agn.spkKey'); // the key never goes to the page
		expect(M.vaultSet).toHaveBeenCalledTimes(1);
	});
	test('none kept: has false; a failed write is write', async () => {
		M.vaultGet.mockResolvedValueOnce('');
		expect(await call('claudeKey', {})).toEqual({ has: false });
		M.vaultSet.mockRejectedValueOnce(new Error('EACCES'));
		expect(await call('claudeKey', { key: 'x' })).toEqual({ error: 'write' });
	});
	test('the old vaultGet / vaultSet / httpPost calls are gone', async () => {
		for (const name of ['vaultGet', 'vaultSet', 'httpPost'])
			expect(await call(name, { key: 'agn.spkKey' })).toEqual({ error: 'Not found' });
	});
});

describe('claude', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});
	test('sends the request to the Messages API with the kept key; answers status and JSON', async () => {
		const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() =>
			Promise.resolve(new Response('{"content":[]}', { status: 200 }))
		);
		vi.stubGlobal('fetch', fetch);
		expect(await call('claude', { request: { model: 'm' } })).toEqual({
			status: 200,
			answer: { content: [] }
		});
		const [url, init] = fetch.mock.calls[0] ?? [];
		expect(url).toBe('https://api.anthropic.com/v1/messages');
		expect(init?.headers).toMatchObject({ 'x-api-key': 'v:agn.spkKey' });
		expect(init?.body).toBe('{"model":"m"}');
	});
	test('no key, no request, a request too long: refused without asking', async () => {
		const fetch = vi.fn();
		vi.stubGlobal('fetch', fetch);
		M.vaultGet.mockResolvedValueOnce('');
		expect(await call('claude', { request: {} })).toEqual({ error: 'no-key' });
		expect(await call('claude', { request: 'x' })).toEqual({ error: 'not-allowed' });
		expect(await call('claude', { request: { t: 'x'.repeat(200_001) } })).toEqual({
			error: 'too-long'
		});
		expect(fetch).not.toHaveBeenCalled();
	});
	test('an answer that is not JSON: answer null', async () => {
		vi.stubGlobal('fetch', () => Promise.resolve(new Response('<html>', { status: 502 })));
		expect(await call('claude', { request: {} })).toEqual({ status: 502, answer: null });
	});
});

describe('the hub channel', () => {
	test('answers the page only', async () => {
		registerCalls();
		const handler = M.handlers.get('hub');
		const page = `file://${root}/page/index.html`;
		expect(await handler?.({ senderFrame: { url: page } }, 'info', {})).toMatchObject({
			canShow: true
		});
		expect(handler?.({ senderFrame: { url: 'https://evil.example/' } }, 'info', {})).toBeNull();
		expect(await handler?.({ senderFrame: { url: page } }, 'constructor', {})).toEqual({
			error: 'Not found'
		});
	});
});
