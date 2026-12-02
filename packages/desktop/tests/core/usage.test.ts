import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const { tempDir, writeCatalog } = await import('../support/fixtures.js');
	const root = tempDir();
	writeCatalog(`${root}/page`);
	process.env.HOME = `${root}/home`;
	return { root };
});
vi.mock('electron', async () => (await import('../support/fixtures.js')).electronStub(root));
vi.mock('../../src/base/index.js', async (load) => ({
	...(await load<typeof import('../../src/base/index.js')>()),
	UI_BUILD: `${root}/page`,
	LNX: true
}));

const { loadCatalog } = await import('../../src/core/catalog.js');
const { D, saved } = await import('../../src/core/settings.js');
const U = await import('../../src/core/usage.js');

const hubJson = path.join(root, 'userData', 'hub.json');
const today = new Date().toISOString().slice(0, 10);
const daysAgo = (n: number): string => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);

beforeAll(async () => {
	await loadCatalog();
});
beforeEach(async () => {
	await saved();
	fs.rmSync(path.join(root, 'userData'), { recursive: true, force: true });
	D.useTrack = false;
	delete D.use;
	delete D.lastOpened;
	delete D.lastFront;
});
afterAll(async () => {
	await saved();
	fs.rmSync(root, { recursive: true, force: true });
});

describe('noteOpened', () => {
	test('tracking on: the open is counted for today and saved', async () => {
		D.useTrack = true;
		U.noteOpened('timer');
		await saved();
		expect(D.use?.['timer']?.[today]).toEqual({ min: 0, opens: 1 });
		const onDisk: unknown = JSON.parse(fs.readFileSync(hubJson, 'utf8'));
		expect(onDisk).toMatchObject({ use: { timer: { [today]: { opens: 1 } } } });
	});
	test('tracking off: nothing is noted or written, but this session still knows it was opened', async () => {
		const before = Date.now();
		U.noteOpened('winonly');
		await saved();
		expect(D.use).toBeUndefined();
		expect(fs.existsSync(hubJson)).toBe(false);
		expect(await U.lastUsed({ key: 'winonly' })).toBeGreaterThanOrEqual(before);
	});
});

describe('use keys', () => {
	test("a key like __proto__ is kept as the app's own entry and never reaches other objects", () => {
		D.useTrack = true;
		U.noteOpened('__proto__');
		expect(Object.hasOwn(D.use ?? {}, '__proto__')).toBe(true);
		expect(({} as Record<string, unknown>)[today]).toBeUndefined();
	});
});

describe('useScore', () => {
	test('minutes plus 5 per open, over the last 60 days; reading changes nothing', () => {
		D.use = {
			timer: {
				[today]: { min: 10, opens: 2 },
				[daysAgo(30)]: { min: 1.4, opens: 0 },
				[daysAgo(90)]: { min: 500, opens: 50 }
			}
		};
		expect(U.useScore('timer')).toBe(21);
		expect(Object.keys(D.use['timer'] ?? {})).toContain(daysAgo(90));
		expect(U.useScore('nothing')).toBe(0);
	});
});

describe('pruneUse', () => {
	test('drops the days older than 60, keeps the rest', () => {
		D.use = {
			timer: { [today]: { min: 1, opens: 0 }, [daysAgo(90)]: { min: 500, opens: 50 } }
		};
		U.pruneUse();
		expect(Object.keys(D.use['timer'] ?? {})).toEqual([today]);
	});
});

describe('lastUsed', () => {
	test("an app's window.json or tray.json, written by the app itself, tells when it was last used", async () => {
		const dir = path.join(root, 'appData', 'Selfy');
		fs.mkdirSync(dir, { recursive: true });
		fs.writeFileSync(path.join(dir, 'tray.json'), '{}');
		fs.utimesSync(path.join(dir, 'tray.json'), 1, 1234567);
		expect(await U.lastUsed({ key: 'selfy' })).toBe(1234567000);
	});
	test('an app nobody used is 0', async () => {
		expect(await U.lastUsed({ key: 'nope' })).toBe(0);
	});
});

describe('forgetUsage', () => {
	test('turning tracking off forgets and saves what was noted', async () => {
		D.use = { timer: { [today]: { min: 1, opens: 1 } } };
		D.lastOpened = { timer: 1 };
		U.forgetUsage();
		await saved();
		expect(D.use).toBeUndefined();
		expect(D.lastOpened).toBeUndefined();
		const onDisk: unknown = JSON.parse(fs.readFileSync(hubJson, 'utf8'));
		expect(onDisk).not.toHaveProperty('use');
	});
});
