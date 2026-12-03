import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { tempDir } from '../support/fixtures.js';

/** what the file system was asked, in order, and which renames it refuses (as Windows does while a file is held) */
/** the renames the file system refuses: (from, to) → refused */
type Refuse = (from: string, to: string) => boolean;
const M = vi.hoisted(() => {
	const state: { events: string[]; refuse: Refuse } = { events: [], refuse: () => false };
	return state;
});
const busyError = (): NodeJS.ErrnoException =>
	Object.assign(new Error('EPERM: operation not permitted, rename'), { code: 'EPERM' });
const short = (p: string): string => path.basename(p);

// the real file system, with every call that matters for durability noted in M.events
vi.mock('node:fs/promises', async (load) => {
	const real = (await load<{ default: typeof import('node:fs/promises') }>()).default;
	const open: typeof real.open = async (file, flags, mode) => {
		const h = await real.open(file, flags, mode);
		const name = short(String(file));
		const writeFile = h.writeFile.bind(h),
			sync = h.sync.bind(h);
		return Object.assign(h, {
			writeFile: (async (data: string) => {
				M.events.push(`write ${name}`);
				await writeFile(data);
			}) as typeof h.writeFile,
			sync: async () => {
				M.events.push(`sync ${name}`);
				await sync();
			}
		});
	};
	const rename: typeof real.rename = async (from, to) => {
		if (M.refuse(String(from), String(to))) throw busyError();
		M.events.push(`rename ${short(String(from))} ${short(String(to))}`);
		await real.rename(from, to);
	};
	return { ...real, default: { ...real, open, rename } };
});
vi.mock('node:fs', async (load) => {
	const real = (await load<{ default: typeof import('node:fs') }>()).default;
	const names = new Map<number, string>();
	const fake = {
		...real,
		openSync: (file: fs.PathLike, flags: fs.OpenMode, mode?: fs.Mode | null) => {
			const fd = real.openSync(file, flags, mode);
			names.set(fd, short(String(file)));
			return fd;
		},
		writeFileSync: (file: fs.PathOrFileDescriptor, data: string) => {
			if (typeof file === 'number') M.events.push(`write ${names.get(file) ?? '?'}`);
			real.writeFileSync(file, data);
		},
		fsyncSync: (fd: number) => {
			M.events.push(`sync ${names.get(fd) ?? '?'}`);
			real.fsyncSync(fd);
		},
		renameSync: (from: fs.PathLike, to: fs.PathLike) => {
			if (M.refuse(String(from), String(to))) throw busyError();
			M.events.push(`rename ${short(String(from))} ${short(String(to))}`);
			real.renameSync(from, to);
		}
	};
	return { ...fake, default: fake };
});

const { writeFileAtomic, writeFileAtomicSync } = await import('../../src/base/atomic.js');
const { readJson, readJsonSync } = await import('../../src/base/index.js');

const root = tempDir();
const dir = path.join(root, 'data');
const file = path.join(dir, 'tray.json');
afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});
beforeEach(() => {
	fs.rmSync(dir, { recursive: true, force: true });
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(file, 'old');
	M.events = [];
	M.refuse = () => false;
});
/** the folder is flushed after the rename too, except on Windows */
const dirSync = process.platform === 'win32' ? [] : ['sync data'];

describe.each([
	['writeFileAtomic', (d: string) => writeFileAtomic(file, d), 'tray.json.tmp', 'tray.json.old'],
	[
		'writeFileAtomicSync',
		(d: string) =>
			new Promise<void>((done) => {
				writeFileAtomicSync(file, d);
				done();
			}),
		'tray.json.sync.tmp',
		'tray.json.sync.old'
	]
])('%s', (_name, write, tmp, aside) => {
	test('writes the temporary file, flushes it, renames it over the file, then flushes the folder', async () => {
		await write('new');
		expect(M.events).toEqual([
			`write ${tmp}`,
			`sync ${tmp}`,
			`rename ${tmp} tray.json`,
			...dirSync
		]);
		expect(fs.readFileSync(file, 'utf8')).toBe('new');
		expect(fs.readdirSync(dir)).toEqual(['tray.json']);
	});

	test('a rename refused for a moment (an antivirus scan) is tried again', async () => {
		let refused = 0;
		M.refuse = (_from, to) => to === file && refused++ < 2;
		await write('new');
		expect(refused).toBe(3);
		expect(fs.readFileSync(file, 'utf8')).toBe('new');
		expect(fs.readdirSync(dir)).toEqual(['tray.json']);
	});

	test('a rename over the file that stays refused: the old file is moved aside, never written into', async () => {
		let overFile = 0;
		// every rename onto the held file is refused until the old one has been moved aside
		M.refuse = (from, to) => to === file && from.endsWith(tmp) && overFile++ < 6;
		await write('new');
		expect(M.events.filter((e) => e.startsWith('rename'))).toEqual([
			`rename tray.json ${aside}`,
			`rename ${tmp} tray.json`
		]);
		expect(fs.readFileSync(file, 'utf8')).toBe('new');
		expect(fs.readdirSync(dir)).toEqual(['tray.json']);
	});

	test('nothing can be renamed: it fails, the old file stays whole, no temporary file is left', async () => {
		M.refuse = () => true;
		await expect(write('new')).rejects.toThrow('EPERM');
		expect(fs.readFileSync(file, 'utf8')).toBe('old');
		expect(fs.readdirSync(dir)).toEqual(['tray.json']);
	});
});

describe('a crash between moving the old file aside and renaming the new one in', () => {
	describe.each([
		['readJson', (f: string) => readJson(f), 'tray.json.tmp', 'tray.json.old'],
		[
			'readJsonSync',
			(f: string) => Promise.resolve(readJsonSync(f)),
			'tray.json.sync.tmp',
			'tray.json.sync.old'
		]
	])('%s', (_name, read, tmp, aside) => {
		beforeEach(() => {
			fs.rmSync(file);
			fs.writeFileSync(path.join(dir, aside), '{"v":"old"}');
		});
		test('the new file was complete: it takes the file’s place', async () => {
			fs.writeFileSync(path.join(dir, tmp), '{"v":"new"}');
			expect(await read(file)).toEqual({ v: 'new' });
			expect(fs.readdirSync(dir)).toEqual(['tray.json']);
		});
		test('no new file: the old one goes back', async () => {
			expect(await read(file)).toEqual({ v: 'old' });
			expect(fs.readdirSync(dir)).toEqual(['tray.json']);
		});
	});

	test('a file that is there is read as it is, whatever lies beside it', async () => {
		fs.writeFileSync(file, '{"v":"now"}');
		fs.writeFileSync(path.join(dir, 'tray.json.old'), '{"v":"old"}');
		expect(await readJson(file)).toEqual({ v: 'now' });
	});
});
