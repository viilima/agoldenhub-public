// The Find tab's state: the picture being looked up, the search (one at a time), the link being typed, the copies
// saved, the copy shown large, a picture dragged over the page.
import type { Found } from '#lib/match/index.js';
import type { Run } from './search/run.svelte.js';
import type { Input, SavedFile } from './types.js';

class FindState {
	input = $state.raw<Input | null>(null);
	run = $state.raw<Run | null>(null);
	/** the link field */
	link = $state('');
	/** copies saved during this picture's searches, by address */
	saved = $state.raw<Readonly<Record<string, SavedFile>>>({});
	/** the copy shown large, or null */
	look = $state.raw<Found | null>(null);
	/** something is being dragged over the page */
	dragging = $state(false);

	/** A new picture: the last search and what it found are forgotten. */
	setInput(input: Input): void {
		this.input = input;
		this.run = null;
		this.saved = {};
		this.look = null;
	}

	/** Back to the start: no picture, no search, an empty link field. */
	clear(): void {
		this.input = null;
		this.run = null;
		this.saved = {};
		this.look = null;
		this.link = '';
	}

	markSaved(url: string, file: SavedFile): void {
		this.saved = { ...this.saved, [url]: file };
	}
}

export const find = new FindState();
