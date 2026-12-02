// The save folder on screen: the folder (once the host said), a change on its way, and the line saying how the last
// change went.
import type { Folder } from './model.js';

/** how the last change went: the folder picked or the default again (with how many saved files moved, and how many couldn't), or why not */
export type Outcome =
	| { readonly kind: 'picked'; readonly moved: number; readonly failed: number }
	| { readonly kind: 'reset'; readonly moved: number; readonly failed: number }
	| { readonly kind: 'failed'; readonly why: string };

class SaveDirState {
	/** null until the host has said */
	folder = $state.raw<Folder | null>(null);
	busy = $state(false);
	outcome = $state.raw<Outcome | null>(null);
}

export const saveDir = new SaveDirState();
