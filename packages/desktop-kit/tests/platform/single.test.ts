// One copy at a time. The second copy's "Force close it" ends a process named by running.json, a file on disk: it
// must only ever end the copy that wrote it, never whatever process now has that id.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, type ChildProcess } from 'node:child_process';
import { afterAll, afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	return { root: tempDir() };
});
type Listener = (...args: unknown[]) => void;
const M = vi.hoisted(() => ({
	locked: true,
	on: new Map<string, Listener>(),
	exit: vi.fn<(code: number) => void>(),
	relaunch: vi.fn(),
	/** the answers to the dialogs, in order (0 = the first button); later ones answer 0 */
	answers: [] as number[],
	asked: [] as { message?: string }[]
}));
vi.mock('electron', async () => {
	const stub = (await import('../support/fixtures.js')).electronStub(root);
	return {
		...stub,
		dialog: {
			showMessageBox: (...args: unknown[]) => {
				const options = args.at(-1) as { message?: string };
				M.asked.push(options);
				return Promise.resolve({ response: M.answers.shift() ?? 0 });
			}
		}
	};
});

const { claim } = await import('../../src/platform/single.js');

const pidFile = path.join(root, 'userData', 'running.json');
const app = {
	getPath: (name: string) => path.join(root, name),
	requestSingleInstanceLock: () => M.locked,
	whenReady: () => Promise.resolve(),
	on: (name: string, fn: Listener) => {
		M.on.set(name, fn);
	},
	exit: M.exit,
	relaunch: M.relaunch
} as unknown as Electron.App;
const writePidFile = (content: unknown): void => {
	fs.mkdirSync(path.dirname(pidFile), { recursive: true });
	fs.writeFileSync(pidFile, JSON.stringify(content));
};
/** a second copy that answers the first question with `choice`; resolves once it has left */
async function secondCopy(choice: number): Promise<void> {
	M.locked = false;
	M.answers = [choice];
	expect(claim(app, 'aGoldenHub')).toBe(false);
	await vi.waitFor(() => {
		expect(M.exit).toHaveBeenCalledWith(0);
	});
}
const children: ChildProcess[] = [];
/** a running program (node) that can stand for the other copy */
async function otherCopy(): Promise<ChildProcess> {
	const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 20000)'], { stdio: 'ignore' });
	children.push(child);
	await new Promise((r) => child.once('spawn', r));
	return child;
}
const isAlive = (pid: number): boolean => {
	try {
		process.kill(pid, 0);
		return true;
	} catch {
		return false;
	}
};

beforeEach(() => {
	vi.clearAllMocks();
	M.on.clear();
	M.asked.length = 0;
	M.locked = true;
	fs.rmSync(path.join(root, 'userData'), { recursive: true, force: true });
});
afterEach(() => {
	for (const c of children.splice(0)) c.kill('SIGKILL');
});
afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});

describe('the first copy', () => {
	test('takes the lock and notes its own process id and program', async () => {
		expect(claim(app, 'aGoldenHub')).toBe(true);
		await vi.waitFor(() => {
			expect(fs.existsSync(pidFile)).toBe(true);
		});
		expect(JSON.parse(fs.readFileSync(pidFile, 'utf8'))).toMatchObject({
			pid: process.pid,
			exe: path.basename(process.execPath).toLowerCase()
		});
	});
	test('removes running.json when it quits, but only if the file is still its own', async () => {
		claim(app, 'aGoldenHub');
		await vi.waitFor(() => {
			expect(fs.existsSync(pidFile)).toBe(true);
		});
		writePidFile({ pid: process.pid + 1 }); // another copy wrote it since
		M.on.get('will-quit')?.();
		expect(fs.existsSync(pidFile)).toBe(true);
		writePidFile({ pid: process.pid });
		M.on.get('will-quit')?.();
		expect(fs.existsSync(pidFile)).toBe(false);
	});
});

describe('a second copy', () => {
	test('asks what to do; "Show the open one" or Cancel just leaves', async () => {
		await secondCopy(0);
		expect(M.asked[0]?.message).toBe('aGoldenHub is already open.');
		expect(M.asked).toHaveLength(1);
		expect(M.relaunch).not.toHaveBeenCalled();
	});
	test.each([
		['no running.json', undefined],
		['a pid that is not a number', { pid: String(process.pid) }],
		['its own process id', { pid: process.pid, exe: 'node' }],
		['a process that is gone', { pid: 2 ** 22 + 12345, exe: 'node' }]
	])(
		'"Force close" with %s ends nothing and says the other copy was not found',
		async (_what, content) => {
			if (content !== undefined) writePidFile(content);
			await secondCopy(1);
			expect(M.asked[1]?.message).toBe("The other copy couldn't be found.");
			expect(M.relaunch).not.toHaveBeenCalled();
		}
	);
	test.runIf(process.platform === 'linux')(
		'"Force close": a process id now used by another program is never ended',
		async () => {
			const other = await otherCopy();
			const pid = other.pid ?? 0;
			writePidFile({ pid, exe: 'agoldenhub' }); // the id was reused by a program of another name
			await secondCopy(1);
			expect(isAlive(pid)).toBe(true);
			expect(M.asked[1]?.message).toBe("The other copy couldn't be found.");
		}
	);
	test.runIf(process.platform === 'linux')(
		'"Force close": an old running.json without the program name never ends the process',
		async () => {
			const other = await otherCopy();
			const pid = other.pid ?? 0;
			writePidFile({ pid });
			await secondCopy(1);
			expect(isAlive(pid)).toBe(true);
			expect(M.asked[1]?.message).toBe("The other copy couldn't be found.");
			other.kill();
		}
	);
	test.runIf(process.platform === 'linux')(
		'"Force close": the copy that wrote running.json is ended, and this one starts again',
		async () => {
			const other = await otherCopy();
			const pid = other.pid ?? 0;
			const exited = new Promise((r) => other.once('exit', r));
			writePidFile({ pid, exe: 'node' });
			await secondCopy(1);
			await exited;
			expect(M.relaunch).toHaveBeenCalledOnce();
			expect(fs.existsSync(pidFile)).toBe(false);
		},
		15000 // starting and ending a second node is slow while other workspaces' tests run alongside
	);
});
