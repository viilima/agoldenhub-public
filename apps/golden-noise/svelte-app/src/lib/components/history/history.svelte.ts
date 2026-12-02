// History: the list and which part of it shows. Saved in `agn.s` as `hist` and `histView`.
import { store, stored } from '#lib/state/stored.js';
import type { SoundParams } from '#lib/components/sound/presets.js';
import { remember, signature } from './model.js';
import { NAME_MAX, type HistoryView } from './presets.js';
import { type HistoryEntry, parseHistory, parseView } from './saved.js';

class History {
	list = $state.raw<HistoryEntry[]>([]);
	view = $state<HistoryView>('all');
	/** the last sound kept (or loaded): the same sound isn't kept twice in a row */
	#last = '';

	load(): void {
		const saved = stored();
		this.list = parseHistory(saved.hist);
		this.view = parseView(saved.histView);
	}

	#save(list: HistoryEntry[]): void {
		this.list = list;
		store({ hist: list });
	}

	/** keeps this sound at the top (unless it was the last one kept) */
	keep(p: SoundParams, name: string, now: number): void {
		const sig = signature(p);
		if (sig === this.#last) return;
		this.#last = sig;
		this.#save(remember(this.list, p, name, now));
	}

	/** a sound was loaded from the list: it isn't kept again for that */
	loaded(p: SoundParams): void {
		this.#last = signature(p);
	}

	setView(view: HistoryView): void {
		this.view = view;
		store({ histView: view });
	}

	toggleFavorite(id: string): void {
		this.#save(this.list.map((e) => (e.id === id ? { ...e, fav: !e.fav } : e)));
	}

	rename(id: string, name: string): void {
		const clean = name.trim().slice(0, NAME_MAX);
		if (!clean) return;
		this.#save(this.list.map((e) => (e.id === id ? { ...e, name: clean } : e)));
	}

	remove(id: string): void {
		const gone = this.list.find((e) => e.id === id);
		if (gone && signature(gone.p) === this.#last) this.#last = '';
		this.#save(this.list.filter((e) => e.id !== id));
	}

	/** removes every non-favorite; how many went */
	clearOthers(): number {
		const kept = this.list.filter((e) => e.fav);
		const removed = this.list.length - kept.length;
		if (removed) this.#save(kept);
		return removed;
	}
}

export const history = new History();
