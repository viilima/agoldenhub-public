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
	/** what requestSingleInstanceLock() answers, in order; the last one again once they run out */
	locks: [true] as boolean[],
	on: new Map<string, Listener>(),
	exit: vi.fn<(code: number) => void>(),
	relaunch: vi.fn(),
	/** the answers to the dialogs, in order (0 = the first button); later ones answer 0 */
	answers: [] as number[],
	asked: [] as { message?: string }[],
	/** the window each question belonged to */
	parents: [] as unknown[]
}));
vi.mock('electron', async () => (await import('../support/fixtures.js')).electronStub(root));
// the app's own pop-up (popup.ts, tested on its own): what it was asked, and the answers in order
vi.mock('../../src/platform/popup.js', () => ({
	box: (parent: unknown, options: { message?: string }) => {
		M.parents.push(parent);
		M.asked.push(options);
		return Promise.resolve({ response: M.answers.shift() ?? 0, checkboxChecked: false });
	}
}));

const { claim } = await import('../../src/platform/single.js');

const pidFile = path.join(root, 'userData', 'running.json');
const app = {
	getPath: (name: string) => path.join(root, name),
	requestSingleInstanceLock: () => (M.locks.length > 1 ? M.locks.shift() : M.locks[0]) ?? false,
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
	M.locks = [false];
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
	await vi.waitFor(() => {
		expect(fs.readFileSync(`/proc/${child.pid}/comm`, 'utf8')).toMatch(/^node/);
	});
	return child;
}
/** the program name a copy writes for itself, as the system names the stand-in (node names its main thread) */
const exeOf = (child: ChildProcess): string =>
	fs.readFileSync(`/proc/${child.pid}/comm`, 'utf8').trim().toLowerCase();
const isAlive = (pid: number): boolean => {
	try {
		process.kill(pid, 0);
		return true;
	} catch {
		return false;
	}
};

/** the waits for the lock (Atomics.wait), answered at once */
const naps = vi.spyOn(Atomics, 'wait').mockReturnValue('timed-out');
const AGAIN = '--single-again';

beforeEach(() => {
	vi.clearAllMocks();
	M.on.clear();
	M.asked.length = 0;
	M.parents.length = 0;
	M.locks = [true];
	fs.rmSync(path.join(root, 'userData'), { recursive: true, force: true });
});
afterEach(() => {
	for (const c of children.splice(0)) c.kill('SIGKILL');
	if (process.argv.at(-1) === AGAIN) process.argv.pop();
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

describe('the lock is taken but no other copy really runs', () => {
	test('waits for the lock and opens without asking', async () => {
		writePidFile({ pid: 2 ** 22 + 12345, exe: 'node' }); // a copy that has gone
		M.locks = [false, false, false, true];
		expect(claim(app, 'aGoldenHub')).toBe(true);
		expect(naps).toHaveBeenCalledTimes(3);
		expect(M.asked).toHaveLength(0);
		await vi.waitFor(() => {
			expect(JSON.parse(fs.readFileSync(pidFile, 'utf8'))).toMatchObject({ pid: process.pid });
		});
	});
	test('waits about 6 s at most (24 × 250 ms), then asks', async () => {
		await secondCopy(2);
		expect(naps).toHaveBeenCalledTimes(24);
		expect(naps.mock.calls.every((c) => c[3] === 250)).toBe(true);
		expect(M.asked[0]?.message).toBe('aGoldenHub is already open.');
	});
	test.runIf(process.platform === 'linux')(
		'a copy that really runs: asks at once, without waiting',
		async () => {
			const other = await otherCopy();
			writePidFile({ pid: other.pid, exe: exeOf(other) });
			await secondCopy(0);
			expect(naps).not.toHaveBeenCalled();
		}
	);
	test.runIf(process.platform === 'linux')(
		'stops waiting once a copy that really runs appears',
		async () => {
			const other = await otherCopy();
			naps.mockImplementation(() => {
				if (naps.mock.calls.length === 2) writePidFile({ pid: other.pid, exe: exeOf(other) });
				return 'timed-out';
			});
			await secondCopy(0);
			expect(naps).toHaveBeenCalledTimes(4); // looked again every 4th wait
			naps.mockReturnValue('timed-out');
		}
	);
});

describe('a second copy', () => {
	test.runIf(process.platform === 'linux')(
		'asks what to do; "Show the open one" or Cancel just leaves while the other copy runs',
		async () => {
			const other = await otherCopy();
			writePidFile({ pid: other.pid, exe: exeOf(other) });
			await secondCopy(0);
			expect(M.asked[0]?.message).toBe('aGoldenHub is already open.');
			expect(M.asked).toHaveLength(1);
			expect(M.relaunch).not.toHaveBeenCalled();
		}
	);
	test('asks in the app’s own pop-up, which belongs to no window (nothing of this copy is open)', async () => {
		await secondCopy(2);
		expect(M.asked[0]).toMatchObject({
			buttons: ['Show the open one', 'Force close it and open this one', 'Cancel'],
			defaultId: 0,
			cancelId: 2
		});
		expect(M.parents).toEqual([null]);
	});
	test('Cancel leaves, even when the other copy has gone meanwhile', async () => {
		await secondCopy(2);
		expect(M.asked).toHaveLength(1);
		expect(M.relaunch).not.toHaveBeenCalled();
	});
	test.each([
		['no running.json', undefined, 0],
		['a pid that is not a number', { pid: String(process.pid) }, 1],
		['its own process id', { pid: process.pid, exe: 'node' }, 0],
		['a process that is gone', { pid: 2 ** 22 + 12345, exe: 'node' }, 1]
	])(
		'with %s (no other copy) any choice but Cancel starts this one again, once, ending nothing',
		async (_what, content, choice) => {
			if (content !== undefined) writePidFile(content);
			await secondCopy(choice);
			expect(M.asked).toHaveLength(1);
			expect(M.relaunch).toHaveBeenCalledWith({
				execPath: process.execPath,
				args: [...process.argv.slice(1), AGAIN]
			});
		}
	);
	test('already started again once: "Force close" says the other copy was not found', async () => {
		process.argv.push(AGAIN);
		await secondCopy(1);
		expect(M.asked[1]?.message).toBe("The other copy couldn't be found.");
		expect(M.relaunch).not.toHaveBeenCalled();
	});
	test.runIf(process.platform === 'linux')(
		'a process id now used by another program is never ended',
		async () => {
			const other = await otherCopy();
			const pid = other.pid ?? 0;
			writePidFile({ pid, exe: 'agoldenhub' }); // the id was reused by a program of another name
			await secondCopy(1);
			expect(isAlive(pid)).toBe(true);
			expect(M.relaunch).toHaveBeenCalledOnce(); // no other copy: this one opens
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
			writePidFile({ pid, exe: exeOf(other) });
			await secondCopy(1);
			await exited;
			expect(M.relaunch).toHaveBeenCalledWith({
				execPath: process.execPath,
				args: process.argv.slice(1)
			});
			expect(fs.existsSync(pidFile)).toBe(false);
		},
		15000 // starting and ending a second node is slow while other workspaces' tests run alongside
	);
});
