// The words of History, English and French. Data only.
import { isFrench } from '#lib/state/language.js';

const en = {
	heading: 'History',
	all: 'All',
	favorites: '★ Favorites',
	hint: 'Every sound you settle on is kept here. ★ keeps it for good; the rest keeps the newest 50.',
	clear: 'Clear non-favorites',
	emptyAll: 'Sounds you try show up here.',
	emptyFav: 'No favorites yet: press ☆ on a sound to keep it.',
	favorite: 'Favorite: keep it for good',
	unfavorite: 'Unfavorite',
	rename: 'Rename',
	remove: 'Delete',
	deleted: 'Deleted from history.',
	cleared: (n: number) => `${n} removed; favorites kept.`,
	justNow: 'just now',
	minAgo: (n: number) => `${n} min ago`,
	hAgo: (n: number) => `${n} h ago`,
	/** the parts of an entry's description */
	parts: {
		lowCut: 'low cut',
		highCut: 'high cut',
		bass: 'bass',
		mid: 'mid',
		treble: 'treble',
		space: 'space',
		warm: 'warm',
		lofi: 'lo-fi'
	}
};

const fr: typeof en = {
	heading: 'Historique',
	all: 'Tous',
	favorites: '★ Favoris',
	hint: 'Chaque son sur lequel vous vous arrêtez est gardé ici. ★ le garde pour de bon ; les autres, les 50 plus récents.',
	clear: 'Effacer les non-favoris',
	emptyAll: 'Les sons que vous essayez apparaissent ici.',
	emptyFav: 'Pas encore de favoris : appuyez sur ☆ à côté d’un son pour le garder.',
	favorite: 'Favori : le garder pour de bon',
	unfavorite: 'Retirer des favoris',
	rename: 'Renommer',
	remove: 'Supprimer',
	deleted: "Supprimé de l'historique.",
	cleared: (n: number) => `${n} supprimés ; favoris gardés.`,
	justNow: "à l'instant",
	minAgo: (n: number) => `il y a ${n} min`,
	hAgo: (n: number) => `il y a ${n} h`,
	parts: {
		lowCut: 'coupe-bas',
		highCut: 'coupe-haut',
		bass: 'graves',
		mid: 'médiums',
		treble: 'aigus',
		space: 'espace',
		warm: 'chaleur',
		lofi: 'lo-fi'
	}
};

export type HistoryTexts = typeof en;
export const texts = isFrench ? fr : en;
