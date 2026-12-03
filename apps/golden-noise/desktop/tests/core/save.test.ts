import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { tempDir } from '../support/fixtures.js';
import * as save from '../../src/core/save.js';

const root = tempDir();
let n = 0;
let file = '';
afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});
beforeEach(async () => {
	await save.cancel();
	file = path.join(root, `noise-${++n}.mp3`);
});
const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

describe('writing a file', () => {
	test('the pieces since the last flush, written that many times, then forgotten', async () => {
		expect(await save.begin(file)).toEqual({ path: file });
		save.append(bytes('ab'));
		save.append(bytes('c'));
		const seen: number[] = [];
		expect(await save.flush(4, (p) => seen.push(p))).toEqual({});
		save.append(bytes('Z'));
		expect(await save.flush(1, (p) => seen.push(p))).toEqual({});
		expect(await save.end()).toEqual({ path: file });
		expect(fs.readFileSync(file, 'utf8')).toBe('abcabcabcabcZ');
		expect(seen).toEqual([25, 50, 75, 100]); // one round: no progress to tell
		expect(save.lastSaved()).toBe(file);
		expect(save.saving()).toBe(false);
	});
	test('a big repeat tells each whole percent once', async () => {
		await save.begin(file);
		save.append(bytes('x'));
		const seen: number[] = [];
		await save.flush(1000, (p) => seen.push(p));
		await save.end();
		expect(seen).toEqual([...Array(101).keys()]); // 0 % (the first rounds) up to 100 %
		expect(fs.statSync(file).size).toBe(1000);
	});
	test('end waits for a flush on its way', async () => {
		await save.begin(file);
		save.append(new Uint8Array(4096));
		const flushing = save.flush(200, () => {});
		expect(await save.end()).toEqual({ path: file });
		expect(await flushing).toEqual({});
		expect(fs.statSync(file).size).toBe(4096 * 200);
	});
	test('a second begin while the first is still opening is refused; only the first file is open', async () => {
		const other = path.join(root, `other-${n}.mp3`);
		const answers = await Promise.all([save.begin(file), save.begin(other)]);
		expect(answers).toEqual([{ path: file }, { error: 'open' }]);
		expect(fs.existsSync(other)).toBe(false);
	});
	test('a folder that cannot be written: open', async () => {
		expect(await save.begin(path.join(root, 'missing', 'x.mp3'))).toEqual({ error: 'open' });
	});
	test('a file that did not reach the disk is not "saved": the sync error is the answer', async () => {
		// FileHandle's prototype: what save's handle is
		const probe = await fs.promises.open(path.join(root, 'probe'), 'w');
		const proto = Object.getPrototypeOf(probe) as { sync: () => Promise<void> };
		await probe.close();
		const sync = vi
			.spyOn(proto, 'sync')
			.mockRejectedValueOnce(Object.assign(new Error('io'), { code: 'EIO' }))
			.mockRejectedValueOnce(Object.assign(new Error('full'), { code: 'ENOSPC' }))
			.mockRejectedValueOnce(Object.assign(new Error('no sync here'), { code: 'EINVAL' }));
		try {
			for (const want of [{ error: 'write' }, { error: 'full' }, { path: file }]) {
				await save.begin(file);
				save.append(bytes('a'));
				await save.flush(1, () => {});
				expect(await save.end()).toEqual(want);
			}
			// the failed ones were never "the file written last"
			expect(save.saving()).toBe(false);
		} finally {
			sync.mockRestore();
		}
	});
	test('nothing open: append, flush and end refuse', async () => {
		expect(save.append(bytes('a'))).toEqual({ error: 'write' });
		expect(await save.flush(1, () => {})).toEqual({ error: 'write' });
		expect(await save.end()).toEqual({ error: 'write' });
	});
});

describe('cancelling', () => {
	test('deletes the half-written file; a second cancel does nothing', async () => {
		await save.begin(file);
		save.append(bytes('abc'));
		await save.flush(2, () => {});
		expect(await save.cancel()).toEqual({});
		expect(fs.existsSync(file)).toBe(false);
		expect(await save.cancel()).toEqual({});
	});
	test('after saveEnd it never deletes the finished file', async () => {
		await save.begin(file);
		save.append(bytes('abc'));
		await save.flush(1, () => {});
		await save.end();
		await save.cancel();
		expect(fs.readFileSync(file, 'utf8')).toBe('abc');
	});
	test('during a flush: the flush stops, then the file is deleted', async () => {
		await save.begin(file);
		save.append(new Uint8Array(1 << 16));
		const flushing = save.flush(10_000, () => {});
		const cancelled = save.cancel();
		expect(await flushing).toEqual({ error: 'stopped' });
		await cancelled;
		expect(fs.existsSync(file)).toBe(false);
	});
	test('a new file while one is unfinished: the unfinished one is deleted', async () => {
		await save.begin(file);
		const next = path.join(root, 'next.mp3');
		await save.begin(next);
		expect(fs.existsSync(file)).toBe(false);
		await save.end();
		expect(fs.existsSync(next)).toBe(true);
	});
	test('quitting mid-file deletes it at once', async () => {
		await save.begin(file);
		save.abandonSync();
		expect(fs.existsSync(file)).toBe(false);
		expect(save.saving()).toBe(false);
	});
});

describe('writeErrorCode', () => {
	const err = (code: string) => Object.assign(new Error(code), { code });
	test.each([
		['ENOSPC', 'full'],
		['EFBIG', 'toobig'],
		['EIO', 'write'],
		['', 'write']
	])('%s is %s', (code, answer) => {
		expect(save.writeErrorCode(err(code))).toBe(answer);
	});
});
