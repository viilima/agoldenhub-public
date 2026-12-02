// A sound store in memory, so the alarm sound list never touches IndexedDB (jsdom has none).
import type { SoundStore } from '#lib/components/timesup/soundStore.js';

/** a store holding `list`; `saved` is every list written to it */
export function memory(list: unknown = null): SoundStore & { saved: unknown[] } {
	const saved: unknown[] = [];
	let held = list;
	return {
		saved,
		load: () => Promise.resolve(held),
		save: (next) => {
			held = next;
			saved.push(next);
			return Promise.resolve();
		}
	};
}
