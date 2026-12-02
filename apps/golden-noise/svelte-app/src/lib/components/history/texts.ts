// The words of History (@agoldenhub/i18n messages `noise_history_*`), read once when the page loads.
import { m } from '@agoldenhub/i18n';

export const texts = {
	heading: m.noise_history_heading(),
	all: m.noise_history_all(),
	favorites: m.noise_history_favorites(),
	hint: m.noise_history_hint(),
	clear: m.noise_history_clear(),
	emptyAll: m.noise_history_emptyAll(),
	emptyFav: m.noise_history_emptyFav(),
	favorite: m.noise_history_favorite(),
	unfavorite: m.noise_history_unfavorite(),
	rename: m.noise_history_rename(),
	remove: m.noise_history_remove(),
	deleted: m.noise_history_deleted(),
	cleared: (n: number) => m.noise_history_cleared({ n }),
	justNow: m.noise_history_justNow(),
	minAgo: (n: number) => m.noise_history_minAgo({ n }),
	hAgo: (n: number) => m.noise_history_hAgo({ n }),
	/** the parts of an entry's description */
	parts: {
		lowCut: m.noise_history_parts_lowCut(),
		highCut: m.noise_history_parts_highCut(),
		bass: m.noise_history_parts_bass(),
		mid: m.noise_history_parts_mid(),
		treble: m.noise_history_parts_treble(),
		space: m.noise_history_parts_space(),
		warm: m.noise_history_parts_warm(),
		lofi: m.noise_history_parts_lofi()
	}
};

export type HistoryTexts = typeof texts;
