// The Windows side of procs.ts: running programs from the helper's "ps" (else tasklist), versions from its "ver|".
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const { tempDir, writeCatalog } = await import('../support/fixtures.js');
	const root = tempDir();
	writeCatalog(`${root}/page`);
	return { root };
});
const M = vi.hoisted(() => ({
	/** the helper's answer to each question (null: it can't answer) */
	helper: vi.fn<(cmd: string, ms?: number) => Promise<string | null>>(),
	/** tasklist (and any other program run) */
	run: vi.fn<(file: string, args: string[]) => Promise<{ ok: boolean; out: string }>>()
}));
vi.mock('electron', async () => (await import('../support/fixtures.js')).electronStub(root));
vi.mock('../../src/base/index.js', async (load) => ({
	...(await load<typeof import('../../src/base/index.js')>()),
	UI_BUILD: `${root}/page`,
	LNX: false,
	run: M.run
}));
vi.mock('../../src/platform/index.js', async (load) => {
	const real = await load<typeof import('../../src/platform/index.js')>();
	return { ...real, aghelper: { ...real.aghelper, ask: M.helper, start: () => Promise.resolve() } };
});

const { loadCatalog } = await import('../../src/core/catalog.js');
const { D, saved } = await import('../../src/core/settings.js');
const P = await import('../../src/core/procs.js');

const TASKLIST =
	'"System Idle Process","0","Services","0","8 K"\r\n' +
	'"aGoldenTimer.exe","4242","Console","1","90,000 K"\r\n' +
	'not a row\r\n';

beforeAll(async () => {
	await loadCatalog();
});
beforeEach(() => {
	M.helper.mockReset().mockResolvedValue(null);
	M.run.mockReset().mockResolvedValue({ ok: false, out: '' });
	delete D.verCache;
});
afterAll(async () => {
	await saved();
	fs.rmSync(root, { recursive: true, force: true });
});

describe('isRunning (Windows)', () => {
	test("the helper's list counts, whatever the case of the name, with or without .exe", async () => {
		M.helper.mockResolvedValue('Brave|AGOLDENTIMER||explorer');
		expect(await P.isRunning('aGoldenTimer.exe')).toBe(true);
		expect(await P.isRunning('agoldentimer')).toBe(true);
		expect(await P.isRunning('WinOnly.exe')).toBe(false);
		expect(M.helper).toHaveBeenCalledWith('ps', 3000);
		expect(M.run).not.toHaveBeenCalled();
	});
	test("without the helper, tasklist's CSV is read (by its full System32 path)", async () => {
		M.run.mockResolvedValue({ ok: true, out: TASKLIST });
		expect(await P.isRunning('aGoldenTimer.exe')).toBe(true);
		expect(await P.isRunning('System Idle Process')).toBe(true);
		const [file, args] = M.run.mock.calls[0] ?? [];
		expect(file).toMatch(/System32[\\/]tasklist\.exe$/);
		expect(args).toEqual(['/FO', 'CSV', '/NH']);
	});
	test('an empty answer from the helper also falls back to tasklist', async () => {
		M.helper.mockResolvedValue('');
		M.run.mockResolvedValue({ ok: true, out: TASKLIST });
		expect(await P.isRunning('aGoldenTimer.exe')).toBe(true);
	});
	test('neither works: nothing counts as running, nothing throws', async () => {
		expect(await P.isRunning('aGoldenTimer.exe')).toBe(false);
	});
});

describe('runningKeys (Windows)', () => {
	test("gives the catalog keys of the open apps, and reuses a look that's under 1.5 s old", async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		try {
			// later than any earlier look in this file, so none of those is reused
			const t0 = Date.now() + 864e5;
			vi.setSystemTime(t0);
			M.helper.mockResolvedValue('winonly|notepad');
			expect(await P.runningKeys()).toEqual(['winonly']);
			M.helper.mockResolvedValue('agoldentimer');
			vi.setSystemTime(t0 + 1000);
			expect(await P.runningKeys()).toEqual(['winonly']); // the same look
			vi.setSystemTime(t0 + 2000);
			expect(await P.runningKeys()).toEqual(['timer']); // a new one
		} finally {
			vi.useRealTimers();
		}
	});
});

describe('fileVersions (Windows)', () => {
	const exe = (name: string, text = 'exe'): string => {
		const f = path.join(root, 'apps', name);
		fs.mkdirSync(path.dirname(f), { recursive: true });
		fs.writeFileSync(f, text);
		return f;
	};
	test('asks the helper for each file once, and keeps a version only of the form x.y.z', async () => {
		const a = exe('A.exe'),
			b = exe('B.exe'),
			c = exe('C.exe');
		const said: Record<string, string> = {
			[`ver|${a}`]: ' 1.2.3 ',
			[`ver|${b}`]: '1.2',
			[`ver|${c}`]: '1.2.3; del *'
		};
		M.helper.mockImplementation((cmd) => Promise.resolve(said[cmd] ?? null));
		expect(await P.fileVersions([a, b, c])).toEqual({ [a]: '1.2.3' });
		M.helper.mockClear();
		expect(await P.fileVersions([a])).toEqual({ [a]: '1.2.3' });
		expect(M.helper).not.toHaveBeenCalled(); // from the cache: the file is unchanged
	});
	test('a path with | or a line break is never sent to the helper', async () => {
		const odd = exe('odd|ver.exe');
		expect(await P.fileVersions([odd])).toEqual({});
		expect(M.helper).not.toHaveBeenCalled();
	});
	test('a cached path that is no longer among the apps found is forgotten', async () => {
		const a = exe('Kept.exe');
		D.verCache = {
			[a]: { sig: '1:1', v: '9.9.9' },
			[path.join(root, 'gone.exe')]: { sig: '1:1', v: '1.0.0' }
		};
		M.helper.mockResolvedValue('2.0.0');
		expect(await P.fileVersions([a])).toEqual({ [a]: '2.0.0' }); // its signature changed: asked again
		expect(Object.keys(D.verCache)).toEqual([a]);
	});
});
