import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';

const { root, home } = await vi.hoisted(async () => {
	const { tempDir, writeCatalog } = await import('../support/fixtures.js');
	const root = tempDir();
	writeCatalog(`${root}/page`);
	process.env.HOME = `${root}/home`;
	return { root, home: `${root}/home` };
});
vi.mock('electron', async () => (await import('../support/fixtures.js')).electronStub(root));
// the Linux side, whatever system runs the tests
vi.mock('../../src/base/index.js', async (load) => ({
	...(await load<typeof import('../../src/base/index.js')>()),
	UI_BUILD: `${root}/page`,
	LNX: true
}));

const { state } = await import('../../src/base/index.js');
const { loadCatalog } = await import('../../src/core/catalog.js');
const { D, saved } = await import('../../src/core/settings.js');
const { fileSig } = await import('../../src/core/locations.js');
const { status } = await import('../../src/core/status.js');

const appImage = path.join(home, 'Applications', 'aGoldenTimer.AppImage');
beforeAll(async () => {
	await loadCatalog();
});
beforeEach(() => {
	fs.rmSync(home, { recursive: true, force: true });
	D.installedVer = {};
	D.latest = { timer: { version: '1.3.0', size: 0 }, winonly: { version: '9.0.0' } };
	D.checkedAt = Date.now();
});
afterAll(async () => {
	await saved();
	fs.rmSync(root, { recursive: true, force: true });
});
const install = (bytes: number): void => {
	fs.mkdirSync(path.dirname(appImage), { recursive: true });
	fs.writeFileSync(appImage, Buffer.alloc(bytes));
};
const timerOf = async () => {
	const s = await status();
	const t = s.apps.find((a) => a.key === 'timer');
	if (!t) throw new Error('no timer in the status');
	return { s, t };
};

describe('status (Linux)', () => {
	test('the whole answer: platform, settings, and every app in catalog order', async () => {
		const s = await status();
		expect(s).toMatchObject({
			platform: 'linux',
			installDir: '',
			version: '1.8.0',
			hasToken: false
		});
		expect(s.apps.map((a) => a.key)).toEqual(['timer', 'winonly', 'selfy']);
		expect(state.lastApps).toBe(s.apps);
	});
	test('an app that is not installed', async () => {
		const { t } = await timerOf();
		expect(t).toMatchObject({
			here: true,
			installed: false,
			path: '',
			version: '',
			updatable: false
		});
		expect(t.latest).toBe('1.3.0');
		expect(t.onlyOn).toBe('Windows and Linux and Android only');
	});
	test('an AppImage aGoldenHub put there, unchanged since: its version counts, and it can update', async () => {
		install(10);
		D.installedVer['timer'] = { version: '1.2.0', path: appImage, sig: await fileSig(appImage) };
		const { t } = await timerOf();
		expect(t).toMatchObject({ installed: true, path: appImage, version: '1.2', updatable: true });
	});
	test('changed since it was put there: unknown, unless it is exactly the newest release by size', async () => {
		install(10);
		D.installedVer['timer'] = { version: '1.2.0', path: appImage, sig: 'old:sig' };
		expect((await timerOf()).t).toMatchObject({ version: '', updatable: false });
		D.latest['timer'] = { version: '1.3.0', size: 10 };
		expect((await timerOf()).t).toMatchObject({ version: '1.3', updatable: false });
	});
	test('apps without a Linux file are listed but not here; one that updates itself shows no latest', async () => {
		const s = await status();
		const winonly = s.apps.find((a) => a.key === 'winonly');
		const selfy = s.apps.find((a) => a.key === 'selfy');
		expect(winonly).toMatchObject({
			here: false,
			installed: false,
			platforms: 'android',
			onlyOn: 'Windows only'
		});
		expect(selfy).toMatchObject({ here: false, selfUpdates: true, latest: '' });
	});
	test('two looks at once share one answer', async () => {
		const a = status(),
			b = status();
		expect(b).toBe(a);
		await a;
		const c = status();
		expect(c).not.toBe(a); // the next look is a new one
		await c;
	});
});
