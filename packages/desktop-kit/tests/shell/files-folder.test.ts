// Settings → Where files are saved on the tray-opt channel: Electron's dialogs are stand-ins, the folders are real.
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	return { root: tempDir() };
});
const M = vi.hoisted(() => ({
	/** the extensions, called the way the channel does (the sender isn't used) */
	ext: new Map<string, (v: unknown) => unknown>(),
	open: vi.fn<() => Promise<{ canceled: boolean; filePaths: string[] }>>(),
	ask: vi.fn(() => Promise.resolve({ response: 0 })),
	openPath: vi.fn(() => Promise.resolve(''))
}));
vi.mock('electron', async () => {
	const stub = (await import('../support/fixtures.js')).electronStub(root);
	return {
		...stub,
		BrowserWindow: { getFocusedWindow: () => null, getAllWindows: () => [] },
		dialog: { showOpenDialog: M.open, showMessageBox: M.ask },
		shell: { openPath: M.openPath }
	};
});
vi.mock('../../src/platform/index.js', () => ({ homeDir: () => path.join(root, 'home') }));
vi.mock('../../src/shell/tray.js', () => ({
	extend: (key: string, fn: (v: unknown) => unknown) => M.ext.set(key, fn)
}));

const { filesFolder } = await import('../../src/shell/files-folder.js');
const own = path.join(root, 'home', 'Files');
const userData = path.join(root, 'userData');
const ask = (v: string): Promise<unknown> => Promise.resolve(M.ext.get('folder')?.(v));
const put = (file: string): void => {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, 'x');
};

beforeEach(() => {
	vi.clearAllMocks();
	fs.rmSync(root, { recursive: true, force: true });
	fs.mkdirSync(root, { recursive: true });
});
afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});

describe('filesFolder', () => {
	test("the default is the app's own Files folder, made when asked for", async () => {
		const f = filesFolder();
		expect(f.dir()).toBe(own);
		expect(fs.existsSync(own)).toBe(true);
		expect(await ask('get')).toEqual({ dir: own, custom: false });
	});
	test('pick: the files saved by default move along when the user says so; the choice is kept', async () => {
		const f = filesFolder();
		put(path.join(own, 'a.jpg'));
		const to = path.join(root, 'Pictures');
		fs.mkdirSync(to);
		M.open.mockResolvedValueOnce({ canceled: false, filePaths: [to] });
		expect(await ask('pick')).toEqual({ dir: to, custom: true, moved: 1, failed: [] });
		expect(fs.existsSync(path.join(to, 'a.jpg'))).toBe(true);
		expect(f.dir()).toBe(to);
		expect(JSON.parse(fs.readFileSync(path.join(userData, 'savedir.json'), 'utf8'))).toEqual({
			dir: to
		});
	});
	test('leaving them: nothing moves, and how many stayed is said', async () => {
		filesFolder();
		put(path.join(own, 'a.jpg'));
		const to = path.join(root, 'Pictures');
		fs.mkdirSync(to);
		M.open.mockResolvedValueOnce({ canceled: false, filePaths: [to] });
		M.ask.mockResolvedValueOnce({ response: 1 });
		expect(await ask('pick')).toMatchObject({ dir: to, moved: 0, left: 1 });
		expect(fs.existsSync(path.join(own, 'a.jpg'))).toBe(true);
	});
	test('from a folder the user picked nothing moves and nothing is asked', async () => {
		const picked = path.join(root, 'Pictures');
		put(path.join(picked, 'theirs.jpg'));
		fs.mkdirSync(userData, { recursive: true });
		fs.writeFileSync(path.join(userData, 'savedir.json'), JSON.stringify({ dir: picked }));
		const f = filesFolder();
		expect(await ask('reset')).toEqual({ dir: own, custom: false, moved: 0, failed: [] });
		expect([M.ask.mock.calls.length, fs.existsSync(path.join(picked, 'theirs.jpg'))]).toEqual([
			0,
			true
		]);
		expect(f.dir()).toBe(own);
	});
	test('a cancelled pick changes nothing', async () => {
		filesFolder();
		M.open.mockResolvedValueOnce({ canceled: true, filePaths: [] });
		expect(await ask('pick')).toEqual({ dir: own, custom: false });
	});
	test('open opens the folder in use', async () => {
		filesFolder();
		await ask('open');
		expect(M.openPath).toHaveBeenCalledWith(own);
	});
});
