import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	return { root: tempDir() };
});
const { homeDoneText, homePlan, homeUninstallText, inside, savedFiles } =
	await import('../../src/shell/danger-home.js');

const home = path.join(root, 'aGolden', 'aGoldenX');
const put = (rel: string, bytes: number): void => {
	const f = path.join(home, rel);
	fs.mkdirSync(path.dirname(f), { recursive: true });
	fs.writeFileSync(f, Buffer.alloc(bytes));
};
afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});
beforeEach(() => {
	fs.rmSync(home, { recursive: true, force: true });
	put('Settings/tray.json', 10);
	put('bin/helper', 10);
	put('notes.txt', 1);
});

describe('savedFiles', () => {
	test('counts every file under Files and its size', () => {
		put('Files/a.mp3', 2 * 1048576);
		put('Files/old/b.mp3', 1048576);
		expect(savedFiles(home)).toEqual({ dir: path.join(home, 'Files'), n: 2, size: '3.0 MB' });
	});
	test('none: 0', () => {
		expect(savedFiles(home).n).toBe(0);
	});
});

describe('homePlan', () => {
	test('everything but Files goes, plus settings kept elsewhere; the .exe goes when inside', () => {
		put('Files/a.mp3', 1);
		const exe = path.join(home, 'aGoldenX.exe');
		const plan = homePlan(home, exe, [path.join(home, 'Settings'), '/elsewhere/data'], false);
		expect(plan.dirs.sort()).toEqual(
			[path.join(home, 'Settings'), path.join(home, 'bin'), '/elsewhere/data'].sort()
		);
		expect(plan.files).toEqual([path.join(home, 'notes.txt')]);
		expect(plan.inHome).toBe(true);
	});
	test('with the box ticked Files goes too', () => {
		put('Files/a.mp3', 1);
		expect(homePlan(home, '/Downloads/aGoldenX.exe', [], true).dirs).toContain(
			path.join(home, 'Files')
		);
		expect(homePlan(home, '/Downloads/aGoldenX.exe', [], true).inHome).toBe(false);
	});
});

describe('texts', () => {
	test('the question names what goes, what stays and where the .exe is', () => {
		put('Files/a.mp3', 1);
		const text = homeUninstallText('aGoldenX', home, '/Downloads/aGoldenX.exe', 'Gone.');
		expect(text).toContain(path.join(home, 'Settings'));
		expect(text).toContain('1 saved files');
		expect(text).toContain('/Downloads/aGoldenX.exe');
	});
	test('the done line says what stayed', () => {
		expect(homeDoneText('aGoldenX', home, '/Downloads/aGoldenX.exe', true)).toBe(
			`aGoldenX is uninstalled. Your saved files stay in ${path.join(home, 'Files')} Its .exe is still here, delete it when you like: /Downloads/aGoldenX.exe`
		);
		expect(homeDoneText('aGoldenX', home, path.join(home, 'x.exe'), false)).toBe(
			'aGoldenX is uninstalled.'
		);
	});
	test('inside is strict', () => {
		expect(inside(path.join(home, 'a'), home)).toBe(true);
		expect(inside(home, home)).toBe(false);
		expect(inside(`${home}2/a`, home)).toBe(false);
	});
});
