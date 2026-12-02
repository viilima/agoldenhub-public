/* What the page can ask for: HUBW.call(name, args) over the 'hub' channel (the kit's preload). Every call goes through
 * the kit's router (own names only, a thrown error becomes { error }), only from the page itself, and reads its
 * arguments only through the argument guards. The calls and their answers: apps/golden-finder/svelte-app/docs/host-bridge.md. */
import { app, ipcMain } from 'electron';
import { createRouter, isTrustedSender, LNX, state, type CallTable } from '../base/index.js';
import { pageUrl } from '../core/index.js';
import { updateCheck, updateInstall } from './update.js';

/** quits a moment after an update has put itself in place */
function quitSoon(): void {
	state.quitting = true;
	setTimeout(() => {
		app.quit();
	}, 300);
}

export const calls: CallTable = {
	info: () => ({ version: app.getVersion(), platform: LNX ? 'linux' : 'windows', canShow: true }),
	updateCheck: () => updateCheck(app.getVersion()),
	updateInstall: () => updateInstall(quitSoon)
};
/** the 'hub' channel: only the page itself is answered */
export function registerCalls(): void {
	const route = createRouter(calls);
	ipcMain.handle('hub', (e, name: unknown, args: unknown) =>
		isTrustedSender(e, pageUrl()) ? route(name, args) : null
	);
}
