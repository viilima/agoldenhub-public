// The Find tab's state: the picture being looked up, the search (one at a time), the link being typed and whether it
// is loading, the copies being saved and saved, the copy shown large, a picture dragged over the page.
import type { Found } from '#lib/match/index.js';
import type { Run } from './search/run.svelte.js';
import type { Input, SavedFile } from './types.js';

class FindState {
	input = $state.raw<Input | null>(null);
	run = $state.raw<Run | null>(null);
	/** the link field */
	link = $state('');
	/** a link is being opened (its Find is off meanwhile) */
	loading = $state(false);
	/** copies being saved now, by address */
	saving = $state.raw<Readonly<Record<string, true>>>({});
	/** copies saved during this picture's searches, by address */
	saved = $state.raw<Readonly<Record<string, SavedFile>>>({});
	/** the copy shown large, or null */
	look = $state.raw<Found | null>(null);
	/** something is being dragged over the page */
	dragging = $state(false);

	/** raised by every picture load, new picture and clear: a load whose number changed was overtaken */
	#load = 0;
	/** the load the link field is waiting for */
	#linkLoad = -1;

	/** A picture starts loading: its number. */
	beginLoad(): number {
		return ++this.#load;
	}

	/** Is load `n` still the latest? */
	isLoad(n: number): boolean {
		return n === this.#load;
	}

	/** A link starts loading: its number; `loading` until it ends or is overtaken. */
	beginLinkLoad(): number {
		this.#linkLoad = this.beginLoad();
		this.loading = true;
		return this.#linkLoad;
	}

	endLinkLoad(n: number): void {
		if (n === this.#linkLoad) this.loading = false;
	}

	/** A new picture: the last search and what it found are forgotten, and loads still running are overtaken. */
	setInput(input: Input): void {
		this.#load++;
		this.loading = false;
		this.input = input;
		this.run = null;
		this.saving = {};
		this.saved = {};
		this.look = null;
	}

	/** Back to the start: no picture, no search, an empty link field; loads still running are overtaken. */
	clear(): void {
		this.#load++;
		this.loading = false;
		this.input = null;
		this.run = null;
		this.saving = {};
		this.saved = {};
		this.look = null;
		this.link = '';
	}

	setSaving(url: string, on: boolean): void {
		const rest: Record<string, true> = {};
		for (const key of Object.keys(this.saving)) if (key !== url) rest[key] = true;
		if (on) rest[url] = true;
		this.saving = rest;
	}

	markSaved(url: string, file: SavedFile): void {
		this.saved = { ...this.saved, [url]: file };
	}
}

export const find = new FindState();
