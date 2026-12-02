// The words of the picture's card, its search and the engines' chips, English and French. Data only. Engine names:
// options/texts.ts.
import { isFrench } from '@agoldenhub/page';
import type { Note, Status } from './model.js';

const countEn = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
const copiesEn = (n: number): string => `${countEn(n, 'copy', 'copies')} found`;
const checkedEn = (s: Status): string =>
	`${countEn(s.checked, 'picture', 'pictures')} checked${s.pages ? `, ${countEn(s.pages, 'page', 'pages')} opened` : ''}`;

const en = {
	yours: 'Your picture',
	go: 'Find the biggest',
	again: 'Search again',
	stop: 'Stop',
	another: 'Another picture',
	linkSource: 'the link you gave',
	needsApp: 'Searching works in the Windows and Linux apps.',
	noEngines: 'Switch on at least one search engine first: Settings → Where to look.',
	engines: 'Search engines',
	open: 'Open',
	openToAnswer: 'Open to answer',
	openTitle: "Shows this engine's own results page",
	retry: 'Retry',
	openLabel: (engine: string): string => `Open ${engine}'s results`,
	openToAnswerLabel: (engine: string): string => `Open to answer ${engine}'s robot check`,
	retryLabel: (engine: string): string => `Retry ${engine}`,
	searching: 'Searching…',
	note: (n: Note): string => {
		switch (n.key) {
			case 'counts':
				return `${countEn(n.pictures, 'picture', 'pictures')}, ${countEn(n.pages, 'page', 'pages')}`;
			case 'ask':
				return 'asks for a robot check (press Open to answer it)';
			case 'refused':
				return `refused the search (error ${n.status})`;
			case 'nothing':
				return 'nothing found';
			case 'noAnswer':
				return "didn't answer";
			case 'unreachable':
				return `couldn't be reached (${n.error})`;
		}
	},
	copies: copiesEn,
	status: (s: Status): string => {
		if (s.phase === 'running') {
			return `${s.asking ? 'Asking the search engines… ' : ''}${s.checked ? `${checkedEn(s)} · ` : ''}${copiesEn(s.found)}`;
		}
		return `${s.phase === 'stopped' ? 'Stopped.' : 'Done.'} ${checkedEn(s)} · ${copiesEn(s.found)}.`;
	}
};

const plural = (n: number, word: string): string => `${n} ${word}${n > 1 ? 's' : ''}`;
const copiesFr = (n: number): string => `${plural(n, 'copie')} trouvée${n > 1 ? 's' : ''}`;
const checkedFr = (s: Status): string =>
	`${plural(s.checked, 'image')} vérifiée${s.checked > 1 ? 's' : ''}${s.pages ? `, ${plural(s.pages, 'page')} ouverte${s.pages > 1 ? 's' : ''}` : ''}`;

const fr: typeof en = {
	yours: 'Votre image',
	go: 'Trouver la plus grande',
	again: 'Chercher à nouveau',
	stop: 'Arrêter',
	another: 'Une autre image',
	linkSource: 'le lien donné',
	needsApp: 'La recherche fonctionne dans les applications Windows et Linux.',
	noEngines: "Activez d'abord au moins un moteur de recherche : Réglages → Où chercher.",
	engines: 'Moteurs de recherche',
	open: 'Ouvrir',
	openToAnswer: 'Ouvrir pour répondre',
	openTitle: 'Affiche la page de résultats de ce moteur',
	retry: 'Réessayer',
	openLabel: (engine: string): string => `Ouvrir les résultats de ${engine}`,
	openToAnswerLabel: (engine: string): string =>
		`Ouvrir pour répondre à la vérification de ${engine}`,
	retryLabel: (engine: string): string => `Réessayer ${engine}`,
	searching: 'Recherche en cours…',
	note: (n: Note): string => {
		switch (n.key) {
			case 'counts':
				return `${plural(n.pictures, 'image')}, ${plural(n.pages, 'page')}`;
			case 'ask':
				return 'demande de prouver que vous êtes humain (Ouvrir pour répondre)';
			case 'refused':
				return `a refusé la recherche (erreur ${n.status})`;
			case 'nothing':
				return 'rien trouvé';
			case 'noAnswer':
				return "n'a pas répondu";
			case 'unreachable':
				return `injoignable (${n.error})`;
		}
	},
	copies: copiesFr,
	status: (s: Status): string => {
		if (s.phase === 'running') {
			return `${s.asking ? 'Interrogation des moteurs de recherche… ' : ''}${s.checked ? `${checkedFr(s)} · ` : ''}${copiesFr(s.found)}`;
		}
		return `${s.phase === 'stopped' ? 'Arrêté.' : 'Terminé.'} ${checkedFr(s)} · ${copiesFr(s.found)}.`;
	}
};

export const texts = isFrench ? fr : en;
