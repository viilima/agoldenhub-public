import path from 'node:path';
import fs from 'node:fs/promises';
import { app } from 'electron';
const ulogFile = (): string => path.join(app.getPath('userData'), 'update-log.txt');
// Every touch of the log waits for the one before: lines keep their order, and the trim below never races an append.
let chain: Promise<unknown> = Promise.resolve();
function queue<T>(job: () => Promise<T>): Promise<T> {
	const next = chain.then(job);
	chain = next.catch(() => {});
	return next;
}
/** Adds a line to the update log (with the time it was asked for). Returns at once; the write follows in order. */
function ulog(m: string): void {
	const line = `${new Date().toISOString().replace('T', ' ').slice(0, 19)}  ${m}\n`;
	queue(async () => {
		await fs.appendFile(ulogFile(), line);
		const L = (await fs.readFile(ulogFile(), 'utf8')).split('\n');
		if (L.length > 560) await fs.writeFile(ulogFile(), L.slice(-501).join('\n')); // only the last 500 lines are kept
	}).catch(() => {});
}
/** the log's last `lines` lines, once the lines asked for before are in; '' without a log */
const readLog = (lines: number): Promise<string> =>
	queue(() => fs.readFile(ulogFile(), 'utf8')).then(
		(t) => t.split('\n').slice(-lines).join('\n'),
		() => ''
	);
/** deletes the log (after the lines asked for before are written) */
const clearLog = (): Promise<void> => queue(() => fs.unlink(ulogFile())).catch(() => {});
/** resolves once every line asked for so far is written (the quit waits for it) */
const logged = (): Promise<unknown> => chain;

export { clearLog, logged, readLog, ulog, ulogFile };
