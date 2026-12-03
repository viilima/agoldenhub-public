import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeEach, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	return { root: tempDir() };
});
vi.mock('electron', async () => (await import('../support/fixtures.js')).electronStub(root));

const { clearLog, logged, readLog, ulog, ulogFile } = await import('../../src/core/log.js');

beforeEach(async () => {
	await clearLog();
	fs.mkdirSync(path.dirname(ulogFile()), { recursive: true });
});
afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});

test('lines are written in the order they were asked for, each with its time', async () => {
	for (let i = 0; i < 20; i++) ulog(`line ${i}`);
	const lines = (await readLog(100)).split('\n').filter(Boolean);
	expect(lines.map((l) => l.replace(/^.{19} {2}/, ''))).toEqual(
		Array.from({ length: 20 }, (_v, i) => `line ${i}`)
	);
	expect(lines[0]).toMatch(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d {2}line 0$/);
});

test('logged() resolves once the lines are on disk', async () => {
	ulog('on disk');
	await logged();
	expect(fs.readFileSync(ulogFile(), 'utf8')).toContain('on disk');
});

test('only about the last 500 lines are kept', async () => {
	for (let i = 0; i < 600; i++) ulog(`n${i}`);
	const lines = (await readLog(10000)).split('\n').filter(Boolean);
	expect(lines.length).toBeLessThanOrEqual(560);
	expect(lines.length).toBeGreaterThanOrEqual(500);
	expect(lines.at(-1)).toMatch(/ n599$/);
});

test('readLog gives the last lines asked for; nothing without a log', async () => {
	expect(await readLog(5)).toBe('');
	for (let i = 0; i < 10; i++) ulog(`r${i}`);
	// the file ends with a newline, so the last of the 3 is the empty end
	expect((await readLog(3)).split('\n')).toEqual([
		expect.stringMatching(/ r8$/),
		expect.stringMatching(/ r9$/),
		''
	]);
});

test('clearLog deletes the log after the lines asked for before it', async () => {
	ulog('gone soon');
	await clearLog();
	expect(fs.existsSync(ulogFile())).toBe(false);
	ulog('after');
	expect(await readLog(5)).toMatch(/ after\n$/);
});
test('a line that cannot be written goes to stderr, and the next written one says how many were lost', async () => {
	const err = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
	fs.rmSync(path.dirname(ulogFile()), { recursive: true, force: true });
	fs.writeFileSync(path.dirname(ulogFile()), 'a file where the folder goes');
	ulog('lost one');
	await logged();
	expect(String(err.mock.calls[0]?.[0])).toMatch(/^update log: .*lost one\n$/);
	err.mockRestore();
	fs.rmSync(path.dirname(ulogFile()));
	fs.mkdirSync(path.dirname(ulogFile()), { recursive: true });
	ulog('back');
	expect(await readLog(5)).toMatch(/\(1 earlier line couldn't be written\)\n.*back/);
});
test('a log that is there but cannot be cleared says so', async () => {
	fs.rmSync(ulogFile(), { force: true });
	fs.mkdirSync(ulogFile()); // a folder: unlink refuses it
	await expect(clearLog()).rejects.toThrow();
	expect(await readLog(5)).toMatch(/^The log couldn't be read: /);
	fs.rmSync(ulogFile(), { recursive: true });
});
