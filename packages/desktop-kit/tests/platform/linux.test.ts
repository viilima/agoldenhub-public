import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { afterAll, describe, expect, test, vi } from 'vitest';
import type { MenuEntry } from '../../src/platform/linux.js';

const { root } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	const root = tempDir();
	// where the app menu and autostart entries go: read when linux.ts loads
	process.env.XDG_DATA_HOME = `${root}/share`;
	process.env.XDG_CONFIG_HOME = `${root}/config`;
	return { root };
});
const linux = await import('../../src/platform/linux.js');

afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});
const entry: MenuEntry = { name: 'Timer\nX', comment: 'Counts', mark: ['X-aGoldenX', 'timer'] };
const menuFile = path.join(root, 'share', 'applications', 'MyTimer.desktop');
const iconFile = path.join(root, 'share', 'icons', 'MyTimer.png');

describe('app menu entries', () => {
	const file = '/home/me/Apps/My "Timer".AppImage';
	test('menuAdd writes an entry named after the file (only safe characters), with its icon and a quoted Exec line', async () => {
		expect(await linux.menuAdd(entry, file, Buffer.from('png'))).toBe(true);
		const text = fs.readFileSync(menuFile, 'utf8');
		expect(text).toContain('Name=Timer X'); // no line break can sneak in a line of its own
		// quoted, " escaped inside the quotes, then that backslash escaped again (an Exec value is a string)
		expect(text).toContain('Exec="/home/me/Apps/My \\\\"Timer\\\\".AppImage"');
		const exec = text.split('\n').find((l) => l.startsWith('Exec=')) ?? '';
		expect(linux.execProgram(exec.slice(5))).toBe(file);
		expect(text).toContain(`Icon=${iconFile}`);
		expect(text).toMatch(/^X-aGoldenX=timer$/m);
		expect(fs.readFileSync(iconFile, 'utf8')).toBe('png');
	});
	test('menuRemove deletes the entry and its icon', async () => {
		await linux.menuRemove(file, 'X-aGoldenX');
		expect(fs.existsSync(menuFile)).toBe(false);
		expect(fs.existsSync(iconFile)).toBe(false);
	});
	test('menuRemove leaves alone an entry without its mark', async () => {
		fs.mkdirSync(path.dirname(menuFile), { recursive: true });
		fs.writeFileSync(menuFile, '[Desktop Entry]\nName=Mine\nX-aGoldenOther=timer\n');
		await linux.menuRemove(file, 'X-aGoldenX');
		expect(fs.existsSync(menuFile)).toBe(true);
	});
	test('without an icon the generic one is used', async () => {
		await linux.menuAdd(entry, '/x/Plain.AppImage', null);
		const text = fs.readFileSync(path.join(root, 'share', 'applications', 'Plain.desktop'), 'utf8');
		expect(text).toContain('Icon=application-x-executable');
	});
});

describe('autostart', () => {
	const auto = path.join(root, 'config', 'autostart');
	test('on writes the entry with its arguments, off removes it, no file does nothing', async () => {
		await linux.autostart('Hub', '/a/aGoldenHub.AppImage', true, ['--hidden']);
		const f = path.join(auto, 'aGoldenHub.desktop');
		expect(fs.readFileSync(f, 'utf8')).toContain('Exec="/a/aGoldenHub.AppImage" --hidden');
		await linux.autostart('Hub', '/a/aGoldenHub.AppImage', false, []);
		expect(fs.existsSync(f)).toBe(false);
		await linux.autostart('Hub', '', true, []);
		expect(fs.readdirSync(auto)).toEqual([]);
	});
	test('autostartRemoveFor removes every entry that starts that file, and only those', async () => {
		fs.mkdirSync(auto, { recursive: true });
		fs.writeFileSync(path.join(auto, 'a.desktop'), 'Exec=/x/Timer.AppImage --tray\n');
		fs.writeFileSync(path.join(auto, 'b.desktop'), 'Name=x\nExec="/x/Timer.AppImage"\n');
		fs.writeFileSync(path.join(auto, 'c.desktop'), 'Exec=/x/Other.AppImage\n');
		fs.writeFileSync(path.join(auto, 'd.txt'), 'Exec=/x/Timer.AppImage\n');
		fs.writeFileSync(path.join(auto, 'e.desktop'), 'Comment=/x/Timer.AppImage\n');
		fs.writeFileSync(path.join(auto, 'f.desktop'), 'Exec=/x/Timer.AppImage.bak\n'); // only a longer name
		expect(await linux.autostartRemoveFor('/x/Timer.AppImage')).toBe(2);
		expect(fs.readdirSync(auto).sort()).toEqual(['c.desktop', 'd.txt', 'e.desktop', 'f.desktop']);
	});
	test('autostartRemoveFor without the folder is 0', async () => {
		fs.rmSync(auto, { recursive: true });
		expect(await linux.autostartRemoveFor('/x/Timer.AppImage')).toBe(0);
	});
});

describe('place', () => {
	test('puts the new file in place (making the folder), runnable, with nothing left beside it', async () => {
		const tmp = path.join(root, 'download.tmp');
		fs.writeFileSync(tmp, 'new version');
		const target = path.join(root, 'Applications', 'Timer.AppImage');
		await linux.place(tmp, target);
		expect(fs.readFileSync(target, 'utf8')).toBe('new version');
		expect(fs.readdirSync(path.dirname(target))).toEqual(['Timer.AppImage']);
		if (process.platform !== 'win32') expect(fs.statSync(target).mode & 0o777).toBe(0o755);
		expect(fs.existsSync(tmp)).toBe(true); // the download itself is the caller's to delete
	});
});

describe.runIf(process.platform === 'linux')('running programs (/proc)', () => {
	test('an AppImage counts by the file it came from, and end() closes it', async () => {
		// a program run from an AppImage carries APPIMAGE=<its file> in its environment
		const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 20000)'], {
			env: { ...process.env, APPIMAGE: '/apps/FakeTest.AppImage' },
			stdio: 'ignore'
		});
		const exited = new Promise((r) => child.once('exit', r));
		try {
			await new Promise((r) => child.once('spawn', r));
			expect((await linux.names()).has('faketest')).toBe(true);
			expect(await linux.end('/elsewhere/FakeTest.AppImage', true)).toBe(true);
			await exited;
			expect((await linux.names()).has('faketest')).toBe(false);
			expect(await linux.end('FakeTest.AppImage')).toBe(false);
		} finally {
			child.kill();
		}
	});
});

describe('execProgram', () => {
	test.each([
		['/x/App.AppImage --hidden', '/x/App.AppImage'],
		['"/x/My App.AppImage" --hidden', '/x/My App.AppImage'],
		['"/x/100%%.AppImage"', '/x/100%.AppImage'],
		// one backslash in the name: \\\\ in the file (quoting, then the string's own escaping)
		['"/x/back\\\\\\\\slash.AppImage"', '/x/back\\slash.AppImage'],
		['', '']
	])('%s starts %s', (value, prog) => {
		expect(linux.execProgram(value)).toBe(prog);
	});
	test('what autostart() writes reads back as the same file, whatever is in its name', async () => {
		const odd = '/home/me/a $b `c` 100% \\d "e".AppImage';
		await linux.autostart('Hub', odd, true, ['--hidden']);
		expect(await linux.autostartRemoveFor(odd)).toBe(1);
	});
});

test('startsFile matches the program of an Exec= line, not a file whose name only contains it', () => {
	const text = '[Desktop Entry]\nName=X\nExec="/x/App.AppImage" --hidden\n';
	expect(linux.startsFile(text, '/x/App.AppImage')).toBe(true);
	expect(linux.startsFile(text, '/x/App')).toBe(false);
	expect(linux.startsFile('Exec=/y/Other.AppImage', '/x/App.AppImage')).toBe(false);
});

describe.runIf(process.platform === 'linux')(
	'RESTART_SCRIPT (an update starting its new AppImage)',
	() => {
		/** a stand-in AppImage: a shell script; runs RESTART_SCRIPT on it with a 2 s wait and resolves once it has ended */
		const restart = (body: string): Promise<string> => {
			const dir = fs.mkdtempSync(path.join(root, 'restart-'));
			const app = path.join(dir, 'X.AppImage');
			fs.writeFileSync(app, `#!/bin/sh\n${body}\n`, { mode: 0o755 });
			fs.writeFileSync(`${app}.old`, '#!/bin/sh\necho old >"$0.ran"\n', { mode: 0o755 });
			return new Promise((done) => {
				spawn('/bin/sh', ['-c', linux.RESTART_SCRIPT, app, '2']).on('exit', () => {
					done(app);
				});
			});
		};
		test('a new copy that says it started keeps its place, and the .old is removed', async () => {
			const app = await restart('touch "$0.ok"; sleep 1');
			expect(fs.existsSync(`${app}.old`)).toBe(false);
			expect(fs.existsSync(`${app}.ok`)).toBe(false);
			expect(fs.readFileSync(app, 'utf8')).toContain('touch');
		}, 15000);
		test('one that quits without saying so is replaced by the .old, which is started', async () => {
			const app = await restart('exit 1');
			expect(fs.readFileSync(app, 'utf8')).toContain('echo old');
			expect(fs.existsSync(`${app}.old`)).toBe(false);
			await vi.waitFor(() => {
				expect(fs.existsSync(`${app}.ran`)).toBe(true);
			});
		}, 15000);
		test('one that hangs is ended after the wait and the .old put back', async () => {
			const app = await restart('sleep 30');
			expect(fs.readFileSync(app, 'utf8')).toContain('echo old');
		}, 15000);
	}
);
