import path from 'node:path';
import fs from 'node:fs/promises';
import { app } from 'electron';
import { errorCode, errorMessage, writeFileAtomic } from '../base/index.js';
const ulogFile = (): string => path.join(app.getPath('userData'), 'update-log.txt');
// Every touch of the log waits for the one before: lines keep their order, and the trim below never races an append.
let chain: Promise<unknown> = Promise.resolve();
function queue<T>(job: () => Promise<T>): Promise<T> {
	const next = chain.then(job);
	chain = next.catch(() => {});
	return next;
}
/** lines that couldn't be written since the last one that could (said in the next line that is) */
let lost = 0;
/** Adds a line to the update log (with the time it was asked for). Returns at once; the write follows in order. A line
 * that can't be written goes to stderr instead, and the next line written says how many were lost. */
function ulog(m: string): void {
	const line = `${new Date().toISOString().replace('T', ' ').slice(0, 19)}  ${m}\n`;
	queue(async () => {
		const note = lost ? `(${lost} earlier line${lost > 1 ? 's' : ''} couldn't be written)\n` : '';
		await fs.appendFile(ulogFile(), note + line);
		lost = 0;
		const L = (await fs.readFile(ulogFile(), 'utf8')).split('\n');
		// only the last 500 lines are kept; written whole or not at all, so a quit mid-trim never cuts the log short
		if (L.length > 560) await writeFileAtomic(ulogFile(), L.slice(-501).join('\n'));
	}).catch((e: unknown) => {
		lost++;
		process.stderr.write(`update log: ${errorMessage(e)} · ${line}`);
	});
}
/** the log's last `lines` lines, once the lines asked for before are in; '' without a log, and what went wrong when it
 * can't be read */
const readLog = (lines: number): Promise<string> =>
	queue(() => fs.readFile(ulogFile(), 'utf8')).then(
		(t) => t.split('\n').slice(-lines).join('\n'),
		(e: unknown) =>
			errorCode(e) === 'ENOENT' ? '' : `The log couldn't be read: ${errorMessage(e)}`
	);
/** deletes the log (after the lines asked for before are written); rejects when it is there and can't be deleted */
const clearLog = (): Promise<void> =>
	queue(() => fs.unlink(ulogFile())).catch((e: unknown) => {
		if (errorCode(e) !== 'ENOENT') throw e;
	});
/** resolves once every line asked for so far is written (the quit waits for it) */
const logged = (): Promise<unknown> => chain;

export { clearLog, logged, readLog, ulog, ulogFile };
