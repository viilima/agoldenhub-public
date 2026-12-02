import { beforeEach, expect, test, vi } from 'vitest';

const load = async () => (await import('#lib/state/host.svelte.js')).hostInfo;

beforeEach(() => {
	vi.resetModules();
});

test('a plain browser: no version, the web, nothing to show files in', async () => {
	const hostInfo = await load();
	expect(hostInfo.version).toBe('');
	expect(hostInfo.platform).toBe('web');
	expect(hostInfo.canShow).toBe(false);
});

test('takes what the desktop app says about itself', async () => {
	const hostInfo = await load();
	hostInfo.receive({ version: '2.1.0', platform: 'windows', canShow: true });
	expect(hostInfo.version).toBe('2.1.0');
	expect(hostInfo.platform).toBe('windows');
	expect(hostInfo.canShow).toBe(true);
});

test('knows Linux and Android', async () => {
	const hostInfo = await load();
	hostInfo.receive({ platform: 'linux' });
	expect(hostInfo.platform).toBe('linux');
	hostInfo.receive({ platform: 'android' });
	expect(hostInfo.platform).toBe('android');
});

test('a system it doesn’t know is the web', async () => {
	const hostInfo = await load();
	hostInfo.receive({ platform: 'macos' });
	expect(hostInfo.platform).toBe('web');
});

test('fields of the wrong kind are read as empty', async () => {
	const hostInfo = await load();
	hostInfo.receive({ version: 2, platform: 1, canShow: 'yes' });
	expect(hostInfo.version).toBe('');
	expect(hostInfo.platform).toBe('web');
	expect(hostInfo.canShow).toBe(false);
});

test('an answer that is not an object changes nothing', async () => {
	const hostInfo = await load();
	hostInfo.receive({ version: '2.1.0', platform: 'linux', canShow: true });
	for (const answer of [null, undefined, 'linux', 42, ['linux']]) hostInfo.receive(answer);
	expect(hostInfo.version).toBe('2.1.0');
	expect(hostInfo.platform).toBe('linux');
	expect(hostInfo.canShow).toBe(true);
});
