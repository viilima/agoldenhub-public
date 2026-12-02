// What the save folder's buttons do: ask where files go, Change… (the host's picker and its own "move what's saved?"
// question), Use the default. Only inside the app: a plain browser downloads its files instead.
import { errorMessage } from '@agoldenhub/types';
import { hasHost } from '#lib/bridge.js';
import { getFolder, pickFolder, resetFolder } from './bridge.js';
import type { Change } from './model.js';
import { UNREADABLE } from './presets.js';
import { saveDir } from './savedir.svelte.js';

/** asks the host where files are saved (the card shows once it has said) */
export async function loadFolder(): Promise<void> {
	if (!hasHost()) return;
	try {
		saveDir.folder = await getFolder();
	} catch {
		// an older host without the call: the card stays hidden
	}
}

async function change(kind: 'picked' | 'reset', ask: () => Promise<Change | null>): Promise<void> {
	if (saveDir.busy || !hasHost()) return;
	saveDir.busy = true;
	try {
		const answer = await ask();
		if (answer?.kind === 'cancelled') return;
		if (answer) {
			saveDir.folder = answer.folder;
			saveDir.outcome = { kind, moved: answer.moved, failed: answer.failed };
		} else saveDir.outcome = { kind: 'failed', why: UNREADABLE };
	} catch (error) {
		saveDir.outcome = { kind: 'failed', why: errorMessage(error) };
	} finally {
		saveDir.busy = false;
	}
}

/** Change…: the host's folder picker; closing it changes nothing */
export const changeFolder = (): Promise<void> => change('picked', pickFolder);

/** Use the default: back to the app's own folder */
export const useDefaultFolder = (): Promise<void> => change('reset', resetFolder);
