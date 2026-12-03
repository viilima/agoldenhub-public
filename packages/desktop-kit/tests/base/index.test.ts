import fs from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import {
	cmdSafe,
	errorCode,
	exists,
	fill,
	isDir,
	isFile,
	keepBackup,
	mapLimit,
	readJson,
	readJsonKept,
	readJsonKeptSync,
	readJsonSync,
	spawnDetached,
	run,
	serial,
	writeFileAtomic,
	writeFileAtomicSync
} from '../../src/base/index.js';
import { tempDir } from '../support/fixtures.js';

const dir = tempDir();
afterAll(() => {
	fs.rmSync(dir, { recursive: true, force: true });
});
const tick = () => new Promise<void>((r) => setTimeout(r, 5));

describe('fill', () => {
	test('puts each value in its numbered place, as often as it appears', () => {
		expect(fill('{2} before {1}, {1} again', 'a', 'b')).toBe('b before a, a again');
	});
	test('a place with no value becomes empty, text without places stays', () => {
		expect(fill('x{3}y', 'a')).toBe('xy');
		expect(fill('plain')).toBe('plain');
	});
	test('a place is one digit: {10} is left as it is', () => {
		expect(fill('{10}', 'a')).toBe('{10}');
	});
});

describe('errorCode', () => {
	test('a system error gives its code', () => {
		let caught: unknown;
		try {
			fs.readFileSync(path.join(dir, 'missing'));
		} catch (e) {
			caught = e;
		}
		expect(errorCode(caught)).toBe('ENOENT');
	});
	test("anything without a string code gives ''", () => {
		for (const v of [null, undefined, 'ENOENT', 5, new Error('x'), { code: 5 }])
			expect(errorCode(v)).toBe('');
	});
});

describe('readJson', () => {
	test('reads and parses a file', async () => {
		const f = path.join(dir, 'ok.json');
		fs.writeFileSync(f, '{"a":[1,2]}');
		expect(await readJson(f)).toEqual({ a: [1, 2] });
		expect(readJsonSync(f)).toEqual({ a: [1, 2] });
	});
	test('rejects for a missing file (with its code) and for text that is not JSON', async () => {
		const missing = path.join(dir, 'none.json');
		await expect(readJson(missing)).rejects.toMatchObject({ code: 'ENOENT' });
		const bad = path.join(dir, 'bad.json');
		fs.writeFileSync(bad, '{nope');
		await expect(readJson(bad)).rejects.toBeInstanceOf(SyntaxError);
		expect(() => readJsonSync(bad)).toThrow(SyntaxError);
	});
});

describe('isFile / isDir / exists', () => {
	const file = path.join(dir, 'a-file');
	fs.writeFileSync(file, 'x');
	test('tell a file from a folder', async () => {
		expect(await isFile(file)).toBe(true);
		expect(await isDir(file)).toBe(false);
		expect(await isFile(dir)).toBe(false);
		expect(await isDir(dir)).toBe(true);
		expect(await exists(file)).toBe(true);
		expect(await exists(dir)).toBe(true);
	});
	test('missing, empty and null paths are simply false', async () => {
		const missing = path.join(dir, 'nothing-here');
		for (const p of [missing, '', null, undefined]) {
			expect(await isFile(p)).toBe(false);
			expect(await isDir(p)).toBe(false);
		}
		expect(await exists(missing)).toBe(false);
	});
});

describe('writeFileAtomic', () => {
	test('makes missing folders, writes the content and leaves no temporary file', async () => {
		const f = path.join(dir, 'deep', 'er', 'out.json');
		await writeFileAtomic(f, 'one');
		await writeFileAtomic(f, 'two');
		expect(fs.readFileSync(f, 'utf8')).toBe('two');
		expect(fs.readdirSync(path.dirname(f))).toEqual(['out.json']);
	});
	test('bytes and a mode; the sync one too', async () => {
		const f = path.join(dir, 'secret.bin');
		await writeFileAtomic(f, new Uint8Array([1, 2, 3]), { mode: 0o600 });
		expect([...fs.readFileSync(f)]).toEqual([1, 2, 3]);
		if (process.platform !== 'win32') expect(fs.statSync(f).mode & 0o777).toBe(0o600);
		writeFileAtomicSync(f, 'sync');
		expect(fs.readFileSync(f, 'utf8')).toBe('sync');
	});
	test('a rename that fails for good rejects, keeps the old file and leaves no temporary file', async () => {
		const target = path.join(dir, 'is-a-folder');
		fs.mkdirSync(path.join(target, 'inside'), { recursive: true });
		await expect(writeFileAtomic(target, 'x')).rejects.toThrow();
		expect(fs.statSync(target).isDirectory()).toBe(true);
		expect(fs.readdirSync(dir).filter((n) => n.startsWith('is-a-folder.'))).toEqual([]);
	});
});

describe('readJsonKept / keepBackup', () => {
	const sub = path.join(dir, 'kept');
	fs.mkdirSync(sub, { recursive: true });
	const f = path.join(sub, 'data.json');
	test('a missing file without a backup is missing', async () => {
		expect(await readJsonKept(f)).toMatchObject({ ok: false, missing: true });
	});
	test('a good file is read; keepBackup copies it', async () => {
		fs.writeFileSync(f, '{"a":1}');
		const got = await readJsonKept(f);
		expect(got).toMatchObject({ ok: true, value: { a: 1 } });
		expect(got.ok && got.fromBackup).toBeFalsy();
		await keepBackup(f);
		expect(fs.readFileSync(`${f}.bak`, 'utf8')).toBe('{"a":1}');
	});
	test('a damaged file is set aside and the backup read instead', async () => {
		fs.writeFileSync(f, '{"a":');
		const got = await readJsonKept(f);
		expect(got).toEqual({ ok: true, value: { a: 1 }, fromBackup: true });
		expect(fs.existsSync(f)).toBe(false);
		const aside = fs.readdirSync(sub).filter((n) => n.startsWith('data.json.bad-'));
		expect(aside).toHaveLength(1);
		expect(fs.readFileSync(path.join(sub, aside[0] ?? ''), 'utf8')).toBe('{"a":');
	});
	test('a damaged file without a backup says where it was set aside', () => {
		fs.rmSync(`${f}.bak`);
		fs.writeFileSync(f, 'nope');
		const got = readJsonKeptSync(f);
		expect(got).toMatchObject({ ok: false, missing: false });
		if (!got.ok && !got.missing) expect(fs.readFileSync(got.setAside, 'utf8')).toBe('nope');
	});
	test('keepBackup of a missing file never rejects', async () => {
		await expect(keepBackup(path.join(sub, 'none.json'))).resolves.toBeUndefined();
	});
});

describe('serial', () => {
	test('never runs two jobs at once', async () => {
		let running = 0,
			most = 0;
		const job = serial(async () => {
			most = Math.max(most, ++running);
			await tick();
			running--;
		});
		await Promise.all([job(), tick().then(job), job(), tick().then(job)]);
		expect(most).toBe(1);
	});
	test('calls while one job waits share it, and it sees the newest state', async () => {
		let value = 0;
		const seen: number[] = [];
		const job = serial(async () => {
			seen.push(value);
			await tick();
		});
		value = 1;
		const first = job(); // starts on the next microtask
		await Promise.resolve();
		await Promise.resolve();
		value = 2;
		const second = job(); // waits for the first
		value = 3;
		const third = job(); // shares the second
		expect(third).toBe(second);
		value = 4;
		await Promise.all([first, second, third]);
		expect(seen).toEqual([1, 4]);
	});
	test('a failing job never rejects and does not stop the next one', async () => {
		let n = 0;
		const job = serial(() => (++n === 1 ? Promise.reject(new Error('disk full')) : tick()));
		await expect(job()).resolves.toBeUndefined();
		await job();
		expect(n).toBe(2);
	});
	test('idle() waits for what is queued', async () => {
		let done = false;
		const job = serial(async () => {
			await tick();
			done = true;
		});
		void job();
		await job.idle();
		expect(done).toBe(true);
	});
});

describe('mapLimit', () => {
	test('keeps the order and never runs more than the limit at once', async () => {
		let running = 0,
			most = 0;
		const out = await mapLimit([5, 1, 4, 2, 3, 0], 2, async (n) => {
			most = Math.max(most, ++running);
			await new Promise((r) => setTimeout(r, n));
			running--;
			return n * 10;
		});
		expect(out).toEqual([50, 10, 40, 20, 30, 0]);
		expect(most).toBe(2);
	});
	test('an empty list gives an empty answer', async () => {
		expect(await mapLimit([], 4, () => Promise.resolve(1))).toEqual([]);
	});
});

describe('run', () => {
	test('gives what the program printed', async () => {
		const r = await run(process.execPath, ['-e', 'process.stdout.write("hi")']);
		expect(r).toEqual({ ok: true, out: 'hi' });
	});
	test('never rejects: a failing or missing program is ok: false', async () => {
		expect((await run(process.execPath, ['-e', 'process.exit(3)'])).ok).toBe(false);
		expect((await run(path.join(dir, 'no-such-program'), [])).ok).toBe(false);
	});
	test('a program that runs too long is ended and counts as failed', async () => {
		const r = await run(process.execPath, ['-e', 'setTimeout(() => {}, 5000)'], { timeout: 100 });
		expect(r.ok).toBe(false);
	});
});

describe('spawnDetached', () => {
	test('a program that is missing is reported to onError, never thrown or left unhandled', async () => {
		const err = await new Promise<Error>((resolve) => {
			const asked = spawnDetached('/no/such/program-aghub', [], {}, resolve);
			expect(asked).toBe(true); // asked to start; the failure comes as an event
		});
		expect(errorCode(err)).toBe('ENOENT');
	});
	test('without onError a failure is still caught', async () => {
		spawnDetached('/no/such/program-aghub', []);
		await new Promise((r) => setTimeout(r, 50)); // an unhandled 'error' would fail the run here
	});
});

describe('cmdSafe', () => {
	test.each([
		['C:\\Users\\me\\aGolden\\App.exe', true],
		['C:\\Program Files (x86)\\A & B\\x.exe', true],
		['C:\\100%done\\x.exe', false],
		['C:\\a"b', false]
	])('%s → %s', (p, ok) => {
		expect(cmdSafe(p)).toBe(ok);
	});
});

describe('PRELOAD', () => {
	test('is the package preload, a CommonJS file next to out/', async () => {
		const { PRELOAD } = await import('../../src/base/index.js');
		const fsSync = await import('node:fs');
		expect(PRELOAD.endsWith('preload.cjs')).toBe(true);
		expect(fsSync.existsSync(PRELOAD)).toBe(true);
	});
});
