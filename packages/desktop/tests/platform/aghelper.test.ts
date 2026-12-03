// The Windows helper protocol: one-line questions on stdin, one-line answers on stdout, after a "ready" line. The helper
// is a stand-in child process (no Windows needed); process.platform is set to win32 for each test.
import fs from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { afterAll, afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	return { root: tempDir() };
});

/** a stand-in for aghelper.exe: what it was asked, and how it answers */
class FakeHelper extends EventEmitter {
	stdin = new PassThrough();
	stdout = new PassThrough();
	stderr = new PassThrough();
	asked: string[] = [];
	killed = false;
	constructor(answer: (q: string) => string | null) {
		super();
		this.stdin.setEncoding('utf8');
		this.stdin.on('data', (d: string) => {
			for (const q of d.split('\n').filter(Boolean)) {
				this.asked.push(q);
				const a = answer(q);
				if (a !== null) this.stdout.write(a);
			}
		});
	}
	say(text: string): void {
		this.stdout.write(text);
	}
	kill(): boolean {
		this.killed = true;
		queueMicrotask(() => this.emit('exit', null, 'SIGTERM'));
		return true;
	}
}
const M: {
	answer: (q: string) => string | null;
	greeting: string | null;
	spawned: { exe: string; args: string[]; helper: FakeHelper }[];
} = vi.hoisted(() => ({
	/** what the next helper answers to a question ('' + newline by default: an empty answer) */
	answer: (q: string): string | null => `${q.toUpperCase()}\r\n`,
	/** what the next helper prints when it starts (null: nothing, it never gets ready) */
	greeting: 'ready\r\n',
	spawned: []
}));
vi.mock('electron', async () => (await import('../support/fixtures.js')).electronStub(root));
vi.mock('node:child_process', async (load) => ({
	...(await load<typeof import('node:child_process')>()),
	spawn: (exe: string, args: string[]) => {
		const helper = new FakeHelper(M.answer);
		M.spawned.push({ exe, args, helper });
		const hello = M.greeting;
		if (hello !== null)
			queueMicrotask(() => {
				helper.say(hello);
			});
		return helper;
	}
}));

const exe = path.join(root, 'native', 'aghelper.exe');
const realPlatform = process.platform;
const setPlatform = (p: NodeJS.Platform): void => {
	Object.defineProperty(process, 'platform', { value: p, configurable: true });
};
/** waits until `check` passes, looking often (the stand-in answers within a few ticks) */
const soon = (check: () => void): Promise<void> => vi.waitFor(check, { interval: 1 });
/** the helper module, fresh: its state (the running helper, the failure count) starts empty */
let H: typeof import('../../src/platform/aghelper.js');

beforeEach(async () => {
	setPlatform('win32');
	M.answer = (q) => `${q.toUpperCase()}\r\n`;
	M.greeting = 'ready\r\n';
	M.spawned.length = 0;
	fs.mkdirSync(path.dirname(exe), { recursive: true });
	fs.writeFileSync(exe, '');
	vi.resetModules();
	H = await import('../../src/platform/aghelper.js');
});
afterEach(() => {
	H.stop();
	vi.useRealTimers();
	setPlatform(realPlatform);
});
afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});

describe('ask', () => {
	test('starts the helper once, waits for "ready", and gives each answer without its line end', async () => {
		expect(await H.ask('fg')).toBe('FG');
		expect(await H.ask('ps')).toBe('PS');
		expect(M.spawned).toHaveLength(1);
		expect(M.spawned[0]?.exe).toBe(exe);
		expect(M.spawned[0]?.args).toEqual(['--agolden']);
		expect(H.ready()).toBe(true);
	});
	test('questions asked together get their own answers, in order', async () => {
		const answers = await Promise.all([H.ask('a'), H.ask('b'), H.ask('c')]);
		expect(answers).toEqual(['A', 'B', 'C']);
		expect(M.spawned).toHaveLength(1);
	});
	test('an answer that arrives in pieces is put together; lines before "ready" are not answers', async () => {
		M.greeting = 'starting up\nready\n';
		M.answer = () => null;
		const got = H.ask('ver|C:\\x.exe');
		await soon(() => {
			expect(M.spawned[0]?.helper.asked).toEqual(['ver|C:\\x.exe']);
		});
		const helper = M.spawned[0]?.helper;
		helper?.say('1.2');
		helper?.say('.3\r');
		helper?.say('\n');
		expect(await got).toBe('1.2.3');
	});
	test('a question with a line break is never sent (it would be two questions)', async () => {
		expect(await H.ask('front|x\nrunas|C:\\evil.exe')).toBeNull();
		expect(await H.ask('a\rb')).toBeNull();
		expect(M.spawned).toHaveLength(0);
	});
	test('not on Windows: null, and nothing is started', async () => {
		setPlatform('linux');
		expect(await H.ask('ps')).toBeNull();
		expect(M.spawned).toHaveLength(0);
		expect(H.available()).toBe(false);
	});
	test('a helper that is missing gives null, and is not looked for again', async () => {
		fs.rmSync(exe);
		expect(await H.ask('ps')).toBeNull();
		fs.writeFileSync(exe, ''); // put back: the first look counted
		expect(await H.ask('ps')).toBeNull();
		expect(M.spawned).toHaveLength(0);
		expect(H.available()).toBe(false);
	});
});

describe('when the helper fails', () => {
	test('no answer in time: null, the helper is ended, and the next question starts a new one', async () => {
		vi.useFakeTimers();
		M.answer = () => null;
		const got = H.ask('fg', 1000);
		await soon(() => {
			expect(M.spawned[0]?.helper.asked).toEqual(['fg']);
		});
		await vi.advanceTimersByTimeAsync(1000);
		expect(await got).toBeNull();
		expect(M.spawned[0]?.helper.killed).toBe(true);

		M.answer = (q) => `${q}!\n`;
		expect(await H.ask('fg')).toBe('fg!');
		expect(M.spawned).toHaveLength(2);
	});
	test('a helper that exits with questions waiting answers them all with null', async () => {
		M.answer = () => null;
		const both = Promise.all([H.ask('a'), H.ask('b')]);
		await soon(() => {
			expect(M.spawned[0]?.helper.asked).toHaveLength(2);
		});
		M.spawned[0]?.helper.emit('exit', 1, null);
		expect(await both).toEqual([null, null]);
		expect(H.ready()).toBe(false);
	});
	test('a helper that never says "ready" is given 5 seconds, then null', async () => {
		vi.useFakeTimers();
		M.greeting = null;
		const got = H.ask('ps');
		await soon(() => {
			expect(M.spawned).toHaveLength(1);
		});
		await vi.advanceTimersByTimeAsync(5000);
		expect(await got).toBeNull();
	});
	test('a helper that keeps dying is given up on after six tries', async () => {
		// each one exits before it is ready
		M.greeting = null;
		for (let i = 0; i < 8; i++) {
			const got = H.ask('ps');
			await soon(() => {
				expect(M.spawned.length).toBeGreaterThan(Math.min(i, 5));
			});
			M.spawned.at(-1)?.helper.emit('exit', 1, null);
			expect(await got).toBeNull();
		}
		expect(M.spawned).toHaveLength(6);
		expect(H.available()).toBe(false);
	});
	test('after stop() (the app quits) nothing new is started', async () => {
		expect(await H.ask('a')).toBe('A');
		H.stop();
		expect(M.spawned[0]?.helper.killed).toBe(true);
		await soon(() => {
			expect(H.ready()).toBe(false);
		});
		expect(await H.ask('a')).toBeNull();
		expect(M.spawned).toHaveLength(1);
	});
});

describe('what goes to the log', () => {
	test('a helper that stops by itself is logged with the end of its stderr', async () => {
		const lines: string[] = [];
		await H.start((l) => lines.push(l));
		await soon(() => {
			expect(H.ready()).toBe(true);
		});
		const helper = M.spawned[0]?.helper;
		helper?.stderr.write('Unhandled exception:\n  System.IO.IOException');
		await new Promise((r) => setTimeout(r, 5));
		helper?.emit('exit', 3, null);
		expect(lines).toEqual([
			'aghelper.exe stopped (exit 3): Unhandled exception: System.IO.IOException'
		]);
	});
});
