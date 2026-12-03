// The words of History, English and French. Data only.
import { isFrench } from '@agoldenhub/page';

const en = {
	heading: 'History',
	empty: 'The pictures you looked up show here, with the biggest copy that was found.',
	off: 'History is off: nothing is kept after a search. Turn it on in Settings → History → Keep a history of my searches.',
	openSettings: 'Open Settings',
	clear: 'Clear history',
	nothingBigger: 'nothing bigger',
	found: (n: number) => `${n} found`,
	open: 'Open',
	link: 'Link',
	remove: 'Take it off the history',
	keep: {
		title: 'Keep a history of my searches',
		hint: 'The last 25 pictures you looked up, with the biggest copy found, on this device only. Off: nothing is kept after a search.'
	},
	askDelete: (n: number) =>
		`History is off now. Delete the ${n} picture${n === 1 ? '' : 's'} already kept in it?`,
	askTitle: 'Delete the history?',
	deleteThem: 'Delete them',
	keepThem: 'Keep them',
	deleted: 'History deleted.'
};

const fr: typeof en = {
	heading: 'Historique',
	empty: 'Les images que vous avez cherchées s’affichent ici, avec la plus grande copie trouvée.',
	off: "L'historique est désactivé : rien n'est gardé après une recherche. Activez-le dans Réglages → Historique → Garder un historique de mes recherches.",
	openSettings: 'Ouvrir les réglages',
	clear: "Effacer l'historique",
	nothingBigger: 'rien de plus grand',
	found: (n: number) => `${n} trouvée${n > 1 ? 's' : ''}`,
	open: 'Ouvrir',
	link: 'Lien',
	remove: "Retirer de l'historique",
	keep: {
		title: 'Garder un historique de mes recherches',
		hint: 'Les 25 dernières images cherchées, avec la plus grande copie trouvée, sur cet appareil seulement. Désactivé : rien n’est gardé après une recherche.'
	},
	askDelete: (n: number) =>
		`L'historique est désactivé. Supprimer ${n === 1 ? "l'image déjà gardée" : `les ${n} images déjà gardées`} ?`,
	askTitle: "Supprimer l'historique ?",
	deleteThem: 'Les supprimer',
	keepThem: 'Les garder',
	deleted: 'Historique supprimé.'
};

export const texts = isFrench ? fr : en;
