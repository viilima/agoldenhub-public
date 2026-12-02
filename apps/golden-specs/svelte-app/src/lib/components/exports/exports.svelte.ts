// The saved files on screen: what is being saved, the message about the last save, the files it made (for Open and
// Share), and the auto-save switch.
import { store, stored } from '#lib/state/index.js';
import type { SavedFile } from './bridge.js';
import { AUTO_SAVE_KEY } from './presets.js';
import { parseAutoSave } from './saved.js';

export type Busy = 'report' | 'summary' | null;

/** the message under the buttons (the component puts it in words) */
export type SaveNote =
	| { readonly kind: 'saving' }
	| {
			readonly kind: 'saved';
			/** a report saved by the button, by itself, or the quick summary */
			readonly what: 'report' | 'auto' | 'summary';
			readonly names: readonly string[];
			/** the folder ('' when the host didn't say which) */
			readonly where: string;
			/** a plain browser's download */
			readonly downloaded: boolean;
	  }
	| { readonly kind: 'failed'; readonly why: string }
	| { readonly kind: 'notOpened'; readonly why: string };

class ExportsState {
	busy = $state.raw<Busy>(null);
	note = $state.raw<SaveNote | null>(null);
	/** the last picture saved (the full one or the summary) */
	picture = $state.raw<SavedFile | null>(null);
	/** the last text report saved */
	text = $state.raw<SavedFile | null>(null);
	autoSave = $state(false);

	/** the saved switch */
	load(): void {
		this.autoSave = parseAutoSave(stored(AUTO_SAVE_KEY));
	}

	setAutoSave(on: boolean): void {
		this.autoSave = on;
		store(AUTO_SAVE_KEY, on);
	}

	/** another level: the message and the Open buttons are about the files of the one before */
	clear(): void {
		this.note = null;
		this.picture = null;
		this.text = null;
	}
}

export const exportsState = new ExportsState();
