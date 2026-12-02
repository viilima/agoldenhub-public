// The save folder's host calls (docs/host-bridge.md): where reports go, the host's own folder picker (which asks
// itself whether to move what's saved), back to the default folder. Answers are narrowed in model.ts.
import { call } from '#lib/bridge.js';
import { type Change, type Folder, readChange, readFolder } from './model.js';

/** where reports are saved now; null when the answer names no folder */
export const getFolder = async (): Promise<Folder | null> => readFolder(await call('saveDirGet'));

/** the host's folder picker; null when the answer is neither a change nor "cancelled" */
export const pickFolder = async (): Promise<Change | null> => readChange(await call('saveDirPick'));

/** back to the default folder; null when the answer names no folder */
export const resetFolder = async (): Promise<Change | null> =>
	readChange(await call('saveDirReset'));
