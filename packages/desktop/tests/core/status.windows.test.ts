// status() on Windows: an app's version is the one stamped in its .exe, else the one aGoldenHub installed there.
import fs from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import type { AppStatus } from '../../src/base/index.js';

const { root } = await vi.hoisted(async () => {
	const { tempDir, writeCatalog } = await import('../support/fixtures.js');
	const root = tempDir();
	writeCatalog(`${root}/page`);
	return { root };
});
const M: {
	/** where each app is found (by key) */
	found: Record<string, string>;
	/** the version stamped in each file (by path) */
	stamped: Record<string, string>;
	running: string[];
} = vi.hoisted(() => ({ found: {}, stamped: {}, running: [] }));
vi.mock('electron', async () => (await import('../support/fixtures.js')).electronStub(root));
vi.mock('../../src/base/index.js', async (load) => ({
	...(await load<typeof import('../../src/base/index.js')>()),
	UI_BUILD: `${root}/page`,
	LNX: false
}));
vi.mock('../../src/core/locations.js', async (load) => ({
	...(await load<typeof import('../../src/core/locations.js')>()),
	findExeAnywhere: (a: { key: string }) => Promise.resolve(M.found[a.key] ?? ''),
	installRoot: () => Promise.resolve('C:\\Users\\me\\aGolden')
}));
vi.mock('../../src/core/procs.js', async (load) => ({
	...(await load<typeof import('../../src/core/procs.js')>()),
	fileVersions: (paths: string[]) =>
		Promise.resolve(
			Object.fromEntries(paths.filter((p) => M.stamped[p]).map((p) => [p, M.stamped[p]]))
		),
	runningKeys: () => Promise.resolve(M.running)
}));

const { loadCatalog } = await import('../../src/core/catalog.js');
const { D, saved } = await import('../../src/core/settings.js');
const { status } = await import('../../src/core/status.js');

const EXE = 'C:\\Users\\me\\aGolden\\aGoldenTimer\\aGoldenTimer.exe';
const timer = async (): Promise<AppStatus> => {
	const t = (await status()).apps.find((a) => a.key === 'timer');
	if (!t) throw new Error('no timer in the status');
	return t;
};
beforeAll(async () => {
	await loadCatalog();
});
beforeEach(() => {
	M.found = { timer: EXE };
	M.stamped = {};
	M.running = [];
	D.installedVer = {};
	D.admin = {};
	D.latest = {
		timer: { version: '1.3.0' },
		winonly: { version: '1.0.0' },
		selfy: { version: '5.0.0' }
	};
	D.checkedAt = Date.now();
});
afterAll(async () => {
	await saved();
	fs.rmSync(root, { recursive: true, force: true });
});

describe('status (Windows)', () => {
	test('the version stamped in the .exe counts, and decides whether it can update', async () => {
		M.stamped[EXE] = '1.2.0';
		expect(await timer()).toMatchObject({
			installed: true,
			path: EXE,
			version: '1.2',
			updatable: true
		});
		M.stamped[EXE] = '1.3.0';
		expect(await timer()).toMatchObject({ version: '1.3', updatable: false });
		M.stamped[EXE] = '1.10.0';
		expect(await timer()).toMatchObject({ version: '1.10', updatable: false }); // compared as numbers
	});
	test('an unstamped .exe (0.0.0) falls back to the version aGoldenHub installed at that path', async () => {
		M.stamped[EXE] = '0.0.0';
		D.installedVer['timer'] = { version: '1.1.0', path: EXE };
		expect(await timer()).toMatchObject({ version: '1.1', updatable: true });
	});
	test('a version installed at another path does not count: unknown, so no update offered', async () => {
		D.installedVer['timer'] = { version: '1.1.0', path: 'C:\\elsewhere\\aGoldenTimer.exe' };
		expect(await timer()).toMatchObject({ installed: true, version: '', updatable: false });
	});
	test('the platform answer: Windows, its install folder, every app here', async () => {
		const s = await status();
		expect(s).toMatchObject({ platform: 'windows', installDir: 'C:\\Users\\me\\aGolden' });
		expect(s.apps.find((a) => a.key === 'winonly')).toMatchObject({ here: true, installed: false });
	});
	test('an app that updates itself never offers an update, whatever GitHub says', async () => {
		M.found['selfy'] = 'C:\\x\\Selfy.exe';
		M.stamped['C:\\x\\Selfy.exe'] = '1.0.0';
		const selfy = (await status()).apps.find((a) => a.key === 'selfy');
		expect(selfy).toMatchObject({
			selfUpdates: true,
			latest: '',
			updatable: false,
			version: '1.0'
		});
	});
	test('"Run as administrator" shows only for an app that lists what it gains from it', async () => {
		D.admin = { timer: true, winonly: true };
		const s = await status();
		expect(s.apps.find((a) => a.key === 'timer')).toMatchObject({
			admin: true,
			adminCan: ['Keep the PC awake']
		});
		expect(s.apps.find((a) => a.key === 'winonly')).toMatchObject({ admin: false, adminCan: [] });
	});
	test('running apps are marked', async () => {
		M.running = ['timer'];
		expect((await timer()).running).toBe(true);
	});
	test("GitHub's last error reaches the page", async () => {
		D.latest['timer'] = { version: '1.3.0', error: "Couldn't reach GitHub." };
		expect((await timer()).latestError).toBe("Couldn't reach GitHub.");
	});
});
