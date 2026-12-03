import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const [nodeFs, nodeOs, nodePath] = await Promise.all([
		import('node:fs'),
		import('node:os'),
		import('node:path')
	]);
	return { root: nodeFs.mkdtempSync(nodePath.join(nodeOs.tmpdir(), 'agelectron-danger-')) };
});
// an unzipped copy is only looked for in a built app
vi.mock('electron', () => ({
	app: {
		isPackaged: true,
		getPath: (name: string) => path.join(root, name),
		getName: () => 'aGoldenX'
	},
	BrowserWindow: {},
	dialog: {},
	shell: {}
}));
vi.mock('../src/files.js', async (load) => ({
	...(await load<typeof import('../src/files.js')>()),
	LNX: false
}));

const { safeRel, unzipped } = await import('../src/danger.js');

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
