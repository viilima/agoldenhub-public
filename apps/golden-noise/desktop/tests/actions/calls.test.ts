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

describe('httpPost', () => {
	test('only to the Claude API', async () => {
		expect(await call('httpPost', { url: 'https://example.com/', headers: {}, body: '' })).toEqual({
			error: 'not-allowed'
		});
	});
});

describe('vault', () => {
	test('vaultGet answers the value, vaultSet whether it is kept encrypted', async () => {
		expect(await call('vaultGet', { key: 'agn.spkKey' })).toEqual({ value: 'v:agn.spkKey' });
		expect(await call('vaultSet', { key: 'agn.spkKey', value: 'sk' })).toEqual({ safe: true });
		expect(M.vaultSet).toHaveBeenCalledWith('agn.spkKey', 'sk');
	});
	test('no key: nothing read, nothing written; a failed write is write', async () => {
		expect(await call('vaultGet', { key: 7 })).toEqual({ value: '' });
		expect(await call('vaultSet', { value: 'x' })).toEqual({ error: 'write' });
		M.vaultSet.mockRejectedValueOnce(new Error('EACCES'));
		expect(await call('vaultSet', { key: 'k', value: 'x' })).toEqual({ error: 'write' });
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
