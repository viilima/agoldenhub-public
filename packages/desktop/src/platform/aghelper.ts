/* aGolden kit: talks to the app's helper program (apps/app-store/windows/helper/AgHelper.cs, built into native\aghelper.exe by the Windows app's own
 * GitHub build). Windows only. It's started once, when first needed, and asked one-line questions; it has no window
 * and runs nothing else. If it's missing or stops answering, ask() gives null and the app does without.
 *   import * as H from './aghelper.js';   await H.ask('fg')  ->  'brave'   (or null) */
import path from 'node:path';
import { spawn, type ChildProcessByStdio } from 'node:child_process';
import type { Readable, Writable } from 'node:stream';
import { app } from 'electron';
import { exists } from '../base/index.js';
type Helper = ChildProcessByStdio<Writable, Readable, Readable>;
/** a question waiting for its answer: `done` gets the line (null when the helper went away), `t` is its time limit */
interface Pending {
	done: (answer: string | null) => void;
	t: ReturnType<typeof setTimeout>;
}
const S: {
	proc: Helper | null;
	ready: boolean;
	queue: Pending[];
	buf: string;
	fails: number;
	quitting: boolean;
	waiters: (() => void)[];
	/** the end of what the helper wrote to stderr (its .NET error, say), kept for the log line when it stops */
	err: string;
	/** where a line about the helper going away goes (the update log), set by the first start(log) */
	log: ((line: string) => void) | null;
} = {
	proc: null,
	ready: false,
	queue: [],
	buf: '',
	fails: 0,
	quitting: false,
	waiters: [],
	err: '',
	log: null
};

async function exePath(): Promise<string> {
	const packed = path.join(process.resourcesPath || '', 'native', 'aghelper.exe'),
		// running from the source: apps/app-store/windows/native, where its build puts it
		dev = path.join(app.getAppPath(), 'native', 'aghelper.exe');
	return app.isPackaged && (await exists(packed)) ? packed : (await exists(dev)) ? dev : '';
}
/** running already, or the app is on its way out (a function, so it is read again after an await) */
const busy = (): boolean => !!S.proc || S.quitting;
// the helper's file doesn't move while the app runs: looked for once
let found: Promise<string> | null = null;
/** Starts the helper if it isn't running. Resolves once it is spawned (or can't be); never rejects. `log`: where a line
 * goes when it can't be started or stops by itself (kept from the first call that gives one). */
async function start(log?: (line: string) => void): Promise<void> {
	if (log) S.log ||= log;
	if (process.platform !== 'win32' || S.proc || S.quitting || S.fails > 5) return;
	const exe = await (found ||= exePath());
	// looked again after the wait: another start() may have spawned it meanwhile, or the app began to quit
	if (busy()) return;
	if (!exe) {
		S.fails = 99;
		S.log?.("aghelper.exe isn't there: running without it");
		return;
	}
	let pr: Helper;
	try {
		pr = spawn(exe, ['--agolden'], { stdio: ['pipe', 'pipe', 'pipe'] });
	} catch (e) {
		S.fails++;
		S.log?.(`couldn't start aghelper.exe: ${e instanceof Error ? e.message : String(e)}`);
		return;
	}
	S.err = '';
	pr.stderr.setEncoding('utf8');
	pr.stderr.on('data', (d: string) => {
		S.err = (S.err + d).slice(-500);
	});
	S.proc = pr;
	S.ready = false;
	S.buf = '';
	S.queue = [];
	pr.stdout.setEncoding('utf8');
	pr.stdout.on('data', (d: string) => {
		S.buf += d;
		for (let i = S.buf.indexOf('\n'); i >= 0; i = S.buf.indexOf('\n')) {
			const line = S.buf.slice(0, i).replace(/\r$/, '');
			S.buf = S.buf.slice(i + 1);
			if (!S.ready) {
				if (line.trim() === 'ready') {
					S.ready = true;
					S.fails = 0;
					for (const w of S.waiters.splice(0)) w();
				}
				continue;
			}
			const q = S.queue.shift();
			if (q) {
				clearTimeout(q.t);
				q.done(line);
			}
		}
	});
	const gone = (why: unknown) => {
		if (S.proc !== pr) return;
		if (!S.quitting) {
			const said = S.err.trim().replace(/\s+/g, ' ');
			S.log?.(
				`aghelper.exe stopped (${why instanceof Error ? why.message : `exit ${String(why)}`})${said ? `: ${said}` : ''}`
			);
		}
		S.proc = null;
		S.ready = false;
		for (const q of S.queue.splice(0)) {
			clearTimeout(q.t);
			q.done(null);
		}
		for (const w of S.waiters.splice(0)) w();
		if (!S.quitting) S.fails++;
	};
	pr.on('exit', gone);
	pr.on('error', gone);
	pr.stdin.on('error', () => {});
}
/** One question. Resolves to the one-line answer, or null when the helper can't answer. Starts it (and waits up to 5 s
 *  for it to be ready) the first time. */
async function ask(cmd: string, ms?: number): Promise<string | null> {
	if (process.platform !== 'win32' || /[\r\n]/.test(cmd)) return null;
	await start();
	if (S.proc && !S.ready)
		await new Promise<void>((r) => {
			S.waiters.push(r);
			setTimeout(r, 5000);
		});
	if (!S.proc || !S.ready) return null;
	const pr = S.proc;
	return new Promise<string | null>((done) => {
		// no answer in time: answers would be out of step from here on, so this one is ended and the next ask starts a new one
		const q: Pending = {
			done,
			t: setTimeout(() => {
				if (S.proc === pr) {
					try {
						pr.kill();
					} catch {}
				}
			}, ms ?? 4000)
		};
		S.queue.push(q);
		try {
			pr.stdin.write(`${cmd}\n`);
		} catch {
			clearTimeout(q.t);
			S.queue.pop();
			done(null);
		}
	});
}
function stop(): void {
	S.quitting = true;
	if (S.proc) {
		try {
			S.proc.stdin.end();
		} catch {}
		try {
			S.proc.kill();
		} catch {}
	}
}
export { ask, start, stop };
export const ready = (): boolean => S.ready;
export const available = (): boolean => process.platform === 'win32' && S.fails <= 5;
