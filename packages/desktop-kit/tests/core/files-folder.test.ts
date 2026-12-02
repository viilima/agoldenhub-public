import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import {
	count,
	freePath,
	isOwnFolder,
	moveAll,
	readChoice,
	SAVEDIR_FILE,
	sameDir,
	startFolder,
	usable,
	within,
	writeChoice
} from '../../src/core/files-folder.js';
import { tempDir } from '../support/fixtures.js';

let root = '';
const put = (file: string, text = 'x'): void => {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, text);
};
beforeEach(() => {
	root = tempDir();
});
afterEach(() => {
	fs.rmSync(root, { recursive: true, force: true });
});

describe('paths', () => {
	test('a folder inside another is within it; a sibling with a longer name is not', () => {
		expect([
			within(path.join(root, 'Files', 'a'), path.join(root, 'Files')),
			within(path.join(root, 'Files2'), path.join(root, 'Files')),
			sameDir(path.join(root, 'a', '..', 'b'), path.join(root, 'b'))
		]).toEqual([true, false, true]);
	});
	test('usable: only an absolute path to a folder that is there', () => {
		put(path.join(root, 'f.txt'));
		expect([
			usable(root),
			usable('relative'),
			usable(path.join(root, 'f.txt')),
			usable('')
		]).toEqual([true, false, false, false]);
	});
	test('freePath never names a file that is there', () => {
		put(path.join(root, 'a.jpg'));
		put(path.join(root, 'a (2).jpg'));
		expect(freePath(path.join(root, 'a.jpg'))).toBe(path.join(root, 'a (3).jpg'));
		expect(freePath(path.join(root, 'b.jpg'))).toBe(path.join(root, 'b.jpg'));
	});
});

describe('savedir.json', () => {
	test('the choice is written and read back as { dir }', () => {
		writeChoice(root, '/somewhere');
		expect(JSON.parse(fs.readFileSync(path.join(root, SAVEDIR_FILE), 'utf8'))).toEqual({
			dir: '/somewhere'
		});
		expect(readChoice(root)).toBe('/somewhere');
	});
	test('no file, broken JSON or a dir that is no string: no choice', () => {
		expect(readChoice(root)).toBe('');
		put(path.join(root, SAVEDIR_FILE), '{broken');
		expect(readChoice(root)).toBe('');
		put(path.join(root, SAVEDIR_FILE), JSON.stringify({ dir: 7 }));
		expect(readChoice(root)).toBe('');
	});
});

describe('moving', () => {
	test('count counts files in sub-folders and their bytes', () => {
		put(path.join(root, 'a', 'x.jpg'), 'abc');
		put(path.join(root, 'a', 'sub', 'y.jpg'), 'de');
		expect(count(path.join(root, 'a'))).toEqual({ n: 2, bytes: 5 });
	});
	test('moveAll moves everything, renames clashes, removes the emptied folder', () => {
		const from = path.join(root, 'old'),
			to = path.join(root, 'new');
		put(path.join(from, 'a.jpg'), 'old');
		put(path.join(from, 'b.jpg'));
		put(path.join(to, 'a.jpg'), 'there');
		expect(moveAll(from, to)).toEqual({ moved: 2, failed: [] });
		expect(fs.readFileSync(path.join(to, 'a (2).jpg'), 'utf8')).toBe('old');
		expect(fs.readFileSync(path.join(to, 'a.jpg'), 'utf8')).toBe('there');
		expect(fs.existsSync(from)).toBe(false);
	});
	test('into a folder inside the old one: nothing moves', () => {
		put(path.join(root, 'old', 'a.jpg'));
		expect(moveAll(path.join(root, 'old'), path.join(root, 'old', 'in'))).toEqual({
			moved: 0,
			failed: ['(the new folder is inside the old one)']
		});
	});
	test('a new folder that cannot be made: nothing moves, and it says why', () => {
		put(path.join(root, 'old', 'a.jpg'));
		put(path.join(root, 'blocker'));
		expect(moveAll(path.join(root, 'old'), path.join(root, 'blocker', 'new'))).toEqual({
			moved: 0,
			failed: ["(the new folder can't be made)"]
		});
		expect(fs.existsSync(path.join(root, 'old', 'a.jpg'))).toBe(true);
	});
	test('the same folder: nothing to do', () => {
		expect(moveAll(root, root)).toEqual({ moved: 0, failed: [] });
	});
});

describe('which folder', () => {
	const places = () => ({
		own: path.join(root, 'home', 'Files'),
		older: [path.join(root, 'Downloads', 'aGoldenX')]
	});
	test('own folders: the Files folder (and inside it) and earlier defaults; a picked folder is not', () => {
		const p = places();
		expect([
			isOwnFolder(p.own, p),
			isOwnFolder(path.join(p.own, '2026'), p),
			isOwnFolder(path.join(root, 'Downloads', 'aGoldenX'), p),
			isOwnFolder(path.join(root, 'Pictures'), p)
		]).toEqual([true, true, true, false]);
	});
	test('at start: the choice, also while it is missing (a USB key taken out)', () => {
		const p = places();
		writeChoice(root, path.join(root, 'Gone'));
		expect(startFolder(root, p)).toBe(path.join(root, 'Gone'));
	});
	test('an earlier default that still has files stays in use and becomes the choice', () => {
		const p = places();
		put(path.join(root, 'Downloads', 'aGoldenX', 'a.jpg'));
		expect(startFolder(root, p)).toBe(path.join(root, 'Downloads', 'aGoldenX'));
		expect(readChoice(root)).toBe(path.join(root, 'Downloads', 'aGoldenX'));
	});
	test('an empty earlier default is removed and the own folder used', () => {
		const p = places();
		fs.mkdirSync(path.join(root, 'Downloads', 'aGoldenX'), { recursive: true });
		expect(startFolder(root, p)).toBe(p.own);
		expect(fs.existsSync(path.join(root, 'Downloads', 'aGoldenX'))).toBe(false);
	});
});
