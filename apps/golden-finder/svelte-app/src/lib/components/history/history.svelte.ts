// The history while the page runs, saved whole in `agoldenfinder:hist` at each change. Kept only while Settings →
// Keep a history of my searches is on (the caller checks: actions.ts).
import { readJson, writeJson } from '@agoldenhub/page';
import { added, removed } from './model.js';
import { HISTORY_KEY, type HistoryEntry, parseHistory } from './saved.js';

class History {
	list = $state.raw<HistoryEntry[]>([]);

	load(): void {
		this.list = parseHistory(readJson(HISTORY_KEY));
	}

	#set(list: HistoryEntry[]): void {
		this.list = list;
		writeJson(HISTORY_KEY, list);
	}

	add(entry: HistoryEntry): void {
		this.#set(added(this.list, entry));
	}

	remove(at: number): void {
		this.#set(removed(this.list, at));
	}

	clear(): void {
		this.#set([]);
	}
}

export const history = new History();
