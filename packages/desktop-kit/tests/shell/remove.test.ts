import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	return { root: tempDir() };
});
vi.mock('electron', async () => {
	const stub = (await import('../support/fixtures.js')).electronStub(root);
	// an unzipped copy is only looked for in a built app
	return { ...stub, app: { ...stub.app, isPackaged: true } };
});
const M = vi.hoisted(() => ({
	LNX: false,
	spawnDetached: vi.fn<(file: string, args: readonly string[], options?: object) => boolean>(
		() => true
	)
}));
vi.mock('../../src/base/index.js', async (load) => ({
	...(await load<typeof import('../../src/base/index.js')>()),
	spawnDetached: M.spawnDetached,
	get LNX() {
		return M.LNX;
	}
}));

const { afterQuitFiles, safeRel, unzipped } = await import('../../src/shell/remove.js');

const dir = path.join(root, 'copy', 'aGoldenX');
const exe = path.join(dir, 'aGoldenX.exe');
const put = (rel: string, text: string): [string, number, string] => {
	const f = path.join(dir, rel);
	fs.mkdirSync(path.dirname(f), { recursive: true });
	fs.writeFileSync(f, text);
	return [rel, Buffer.byteLength(text), crypto.createHash('sha256').update(text).digest('hex')];
};
const writeList = (list: unknown): void => {
	fs.mkdirSync(path.join(dir, 'resources'), { recursive: true });
	fs.writeFileSync(path.join(dir, 'resources', 'app-files.json'), JSON.stringify(list));
};
beforeEach(() => {
	fs.rmSync(path.join(root, 'copy'), { recursive: true, force: true });
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(exe, 'exe');
});
afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});

describe('safeRel', () => {
	test.each(['a.dll', 'resources/app.asar', 'locales\\de.pak'])('%s is a path inside', (r) => {
		expect(safeRel(r)).toBe(true);
	});
	test.each(['', '../x', 'a/../../x', './a', '/etc/passwd', 'C:\\Windows\\x', 'c:x', 7, null])(
		'%s is refused',
		(r) => {
			expect(safeRel(r)).toBe(false);
		}
	);
});

describe('unzipped', () => {
	test('only listed files that still match name, size and SHA-256 go; changed ones stay', async () => {
		const same = put('a.dll', 'aaa');
		const changed = put('b.dll', 'bbb');
		fs.writeFileSync(path.join(dir, 'b.dll'), 'BBB'); // same size, other content
		const resized = put('c.dll', 'ccc');
		fs.writeFileSync(path.join(dir, 'c.dll'), 'cccc');
		writeList({
			exe: 'aGoldenX.exe',
			files: [same, changed, resized, ['../outside.txt', 1, 'x'], ['gone.dll', 1, 'x']],
			dirs: ['locales', '../up']
		});
		const z = await unzipped(exe);
		expect(z && !z.noList).toBe(true);
		if (!z || z.noList) return;
		expect(z.files).toEqual([path.join(dir, 'a.dll')]);
		expect(z.kept.sort()).toEqual([path.join(dir, 'b.dll'), path.join(dir, 'c.dll')]);
		expect(z.dirs).toEqual([path.join(dir, 'locales')]);
		expect(z.top).toBe(dir);
	});
	test("a list for another .exe counts as no list: only the .exe goes (if it's an app folder)", async () => {
		writeList({ exe: 'Other.exe', files: [] });
		fs.writeFileSync(path.join(dir, 'resources', 'app.asar'), 'x');
		expect(await unzipped(exe)).toMatchObject({ noList: true, files: [] });
	});
	test('no list and no app.asar: not an unzipped copy', async () => {
		expect(await unzipped(exe)).toBeNull();
	});
	test("a person's own folder (Downloads) is never removed as the copy's folder", async () => {
		const dl = path.join(root, 'downloads');
		fs.mkdirSync(path.join(dl, 'resources'), { recursive: true });
		fs.writeFileSync(path.join(dl, 'aGoldenX.exe'), 'exe');
		fs.writeFileSync(
			path.join(dl, 'resources', 'app-files.json'),
			JSON.stringify({ exe: 'aGoldenX.exe', files: [] })
		);
		const z = await unzipped(path.join(dl, 'aGoldenX.exe'));
		expect(z && !z.noList && z.top).toBe('');
	});
});

describe('afterQuitFiles', () => {
	beforeEach(() => {
		M.spawnDetached.mockClear();
	});
	test('Linux: waits for this process, deletes files, then folders, then the folder only if empty', () => {
		M.LNX = true;
		afterQuitFiles('Removing X...', ["/h/a'b.txt"], ['/h/Settings'], '/h', 'X is uninstalled.');
		const [prog, args] = M.spawnDetached.mock.calls[0] ?? [];
		expect(prog).toBe('/bin/sh');
		expect(args?.[1]).toBe(
			`while kill -0 ${process.pid} 2>/dev/null; do sleep 0.4; done; sleep 0.5; rm -f '/h/a'\\''b.txt'; rm -rf '/h/Settings'; rmdir '/h' 2>/dev/null`
		);
		expect(M.spawnDetached.mock.calls[1]).toEqual(['notify-send', ['X is uninstalled.']]);
		M.LNX = false;
	});
	test('says whether it started: false when the shell could not be', () => {
		M.LNX = true;
		M.spawnDetached.mockReturnValueOnce(false);
		expect(afterQuitFiles('Removing X...', ['/h/x'], [], '', '')).toBe(false);
		expect(M.spawnDetached).toHaveBeenCalledTimes(1);
		expect(afterQuitFiles('Removing X...', ['/h/x'], [], '', '')).toBe(true);
		M.LNX = false;
	});
	test('Windows: one visible command window, in the same order, the text without cmd characters', () => {
		M.LNX = false;
		afterQuitFiles('Removing X & Y...', ['C:\\h\\X.exe'], ['C:\\h\\bin'], 'C:\\h', 'Done (all).');
		const [, args, options] = M.spawnDetached.mock.calls[0] ?? [];
		const line = String(args?.[1]);
		expect(line).toMatch(/^chcp 65001 >nul & title Removing X {2}Y\.\.\. & /);
		expect(line.indexOf('del /f /q "C:\\h\\X.exe"')).toBeLessThan(
			line.indexOf('rmdir /s /q "C:\\h\\bin"')
		);
		expect(line).toContain('rmdir "C:\\h" 2>nul');
		expect(line).toContain('echo Done all.');
		expect(options).toMatchObject({ windowsHide: false, windowsVerbatimArguments: true });
	});
});
