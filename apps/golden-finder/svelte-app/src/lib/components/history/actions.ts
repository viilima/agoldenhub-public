// What History's switch and buttons do, and how a finished search is kept.
import { options } from '#lib/components/options/index.js';
import { toast } from '#lib/state/index.js';
import { history } from './history.svelte.js';
import type { HistoryEntry } from './saved.js';
import { texts } from './texts.js';

/** a search ended: kept only while History is on (off, nothing is kept) */
export function keep(entry: HistoryEntry): void {
	if (options.current.hist) history.add(entry);
}

/**
 * Settings → Keep a history of my searches. Turning it off with searches kept asks (through `ask`) whether to delete
 * them; the answer decides.
 */
export async function setKeeping(on: boolean, ask: (n: number) => Promise<boolean>): Promise<void> {
	options.set('hist', on);
	const n = history.list.length;
	if (on || !n) return;
	if (await ask(n)) {
		history.clear();
		toast.show(texts.deleted);
	}
}
