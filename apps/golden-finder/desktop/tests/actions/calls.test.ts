import { beforeEach, describe, expect, test, vi } from 'vitest';

type Handler = (e: unknown, name: unknown, args: unknown) => unknown;
const M = vi.hoisted(() => ({ handlers: new Map<string, Handler>() }));
vi.mock('electron', () => ({
	app: { getVersion: () => '1.5.0', getAppPath: () => '/nowhere', quit: vi.fn() },
	ipcMain: { handle: (channel: string, fn: Handler) => M.handlers.set(channel, fn) }
}));
vi.mock('../../src/actions/update.js', () => ({
	updateCheck: (current: string) => Promise.resolve({ available: false, current }),
	updateInstall: () => Promise.resolve({})
}));

const { calls, registerCalls } = await import('../../src/actions/calls.js');
const { createRouter } = await import('@agoldenhub/desktop-kit/base');
const call = createRouter(calls);

beforeEach(() => {
	vi.clearAllMocks();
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

describe('the hub channel', () => {
	test('a sender that is not the page gets nothing', async () => {
		registerCalls();
		const handler = M.handlers.get('hub');
		expect(handler).toBeDefined();
		const stranger = { senderFrame: { url: 'https://example.com/' }, sender: {} };
		expect(await handler?.(stranger, 'info', {})).toBeNull();
	});
});
