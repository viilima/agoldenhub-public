import { isRunning } from '../core/index.js';
import { LNX, run, sleep, sys32 } from '../base/index.js';
import { linux } from '../platform/index.js';
/** Force-closes every copy of an app (and what it started). Resolves to true when one was running. */
async function closeApp(exeName: string): Promise<boolean> {
	if (LNX) {
		const hit = await linux.end(exeName, true);
		await sleep(400);
		return hit;
	}
	// taskkill's exit code: 0 when it closed something (its text is translated on non-English Windows)
	return (await run(sys32('taskkill.exe'), ['/F', '/T', '/IM', exeName])).ok;
}
/** Asks an app to close the normal way (like clicking its X): taskkill without /F on Windows, SIGTERM on Linux. */
async function askClose(exeName: string): Promise<boolean> {
	if (LNX) {
		await linux.end(exeName, false);
		return false;
	}
	return (await run(sys32('taskkill.exe'), ['/T', '/IM', exeName])).ok;
}
/** Asks it to close the normal way (so it saves), then ends it if it's still there. */
async function closeGently(exeName: string): Promise<boolean> {
	const wasRunning = LNX && (await isRunning(exeName));
	const asked = await askClose(exeName);
	for (let i = 0; i < 12 && (await isRunning(exeName)); i++) await sleep(500);
	if (await isRunning(exeName)) await closeApp(exeName);
	return LNX ? wasRunning : asked;
}

export { askClose, closeApp, closeGently };
