// The words of the New timer and Running cards, English and French. The kinds' names (5m break…) are saved data,
// kept in presets.ts.
import { isFrench } from '#lib/texts.js';
import type { FormError } from './model.js';

interface Words {
	newTitle: string;
	name: string;
	random: string;
	inRange: string;
	custom: string;
	anyTime: string;
	shortest: string;
	longest: string;
	shortestMinutes: string;
	shortestSeconds: string;
	longestMinutes: string;
	longestSeconds: string;
	hoursUnit: string;
	minutesUnit: string;
	secondsUnit: string;
	quickRanges: string;
	quickRangeNames: readonly string[];
	rangeHint: string;
	customName: string;
	customPlaceholder: string;
	length: string;
	hours: string;
	minutes: string;
	seconds: string;
	quickLengths: string;
	quickLengthNames: readonly string[];
	category: string;
	note: string;
	notePlaceholder: string;
	start: string;
	savePreset: string;
	presets: string;
	startPreset: (name: string) => string;
	removePreset: (name: string) => string;
	errors: Record<FormError, string>;
	runningTitle: string;
	empty: string;
	/** the random timer's card */
	randomTitle: string;
	fromCoinPage: string;
	secretLength: string;
	running: string;
	paused: string;
	done: string;
	doneBig: string;
	of: (length: string) => string;
	estDone: (at: number) => string;
	finishedAt: (at: number) => string;
	/** an alarm's countdown: when it rings (`otherDay`: not today, so the weekday too) */
	rings: (at: number, otherDay: boolean) => string;
	turnOffAlarm: string;
	pause: string;
	resume: string;
	addMinute: string;
	cancel: string;
	stop: string;
	dismiss: string;
	again: string;
}

const time = (at: number, locale: string | undefined): string =>
	new Date(at).toLocaleTimeString(locale ?? [], { hour: 'numeric', minute: '2-digit' });
const weekday = (at: number, locale: string | undefined): string =>
	new Date(at).toLocaleDateString(locale ?? [], { weekday: 'short' });

const EN: Words = {
	newTitle: 'New timer',
	name: 'Name',
	random: 'Random',
	inRange: 'in a range',
	custom: 'Custom',
	anyTime: 'any time',
	shortest: 'Shortest',
	longest: 'Longest',
	shortestMinutes: 'Shortest minutes',
	shortestSeconds: 'Shortest seconds',
	longestMinutes: 'Longest minutes',
	longestSeconds: 'Longest seconds',
	hoursUnit: 'h',
	minutesUnit: 'm',
	secondsUnit: 's',
	quickRanges: 'Quick ranges',
	quickRangeNames: ['5–20 s', '30 s–3 min', '1–10 min', '10–30 min'],
	rangeHint:
		'The same range as the Random timer on the first tab: change it here or there. A length is picked between the two each time you start.',
	customName: 'Custom name (optional)',
	customPlaceholder: 'Custom',
	length: 'Length (1 s to 24 h)',
	hours: 'Hours',
	minutes: 'Minutes',
	seconds: 'Seconds',
	quickLengths: 'Quick lengths',
	quickLengthNames: ['30 s', '1 min', '5 min', '10 min', '15 min', '30 min', '1 h', '2 h'],
	category: 'Category',
	note: 'Note',
	notePlaceholder: 'Optional. You can also add notes later in the log.',
	start: 'Start timer',
	savePreset: 'Save as preset',
	presets: 'Presets',
	startPreset: (name) => `Start ${name}`,
	removePreset: (name) => `Remove preset ${name}`,
	errors: {
		tooShort: 'Set at least 1 second.',
		tooLong: 'The longest timer is 24 hours.',
		tooMany: 'You can run up to 20 timers at once. Finish or cancel one first.',
		tooManyPresets: 'You can keep up to 24 presets. Remove one first.'
	},
	runningTitle: 'Running',
	empty: 'No timers running. Start one above or tap a preset. You can run several at once.',
	randomTitle: 'Random timer',
	fromCoinPage: 'from the coin page',
	secretLength: 'secret length',
	running: 'Running',
	paused: 'Paused',
	done: 'Done',
	doneBig: 'Done!',
	of: (length) => `of ${length}`,
	estDone: (at) => `Est. done ${time(at, undefined)}`,
	finishedAt: (at) => `Finished at ${time(at, undefined)}`,
	rings: (at, otherDay) =>
		`Rings ${otherDay ? `${weekday(at, undefined)} ` : ''}${time(at, undefined)}`,
	turnOffAlarm: 'Turn off this alarm',
	pause: 'Pause',
	resume: 'Resume',
	addMinute: '+1 min',
	cancel: 'Cancel',
	stop: 'Stop',
	dismiss: 'Dismiss',
	again: 'Run again'
};

const FR: Words = {
	newTitle: 'Nouveau minuteur',
	name: 'Nom',
	random: 'Aléatoire',
	inRange: 'dans une plage',
	custom: 'Personnalisé',
	anyTime: 'durée libre',
	shortest: 'Le plus court',
	longest: 'Le plus long',
	shortestMinutes: 'Minutes, au plus court',
	shortestSeconds: 'Secondes, au plus court',
	longestMinutes: 'Minutes, au plus long',
	longestSeconds: 'Secondes, au plus long',
	hoursUnit: 'h',
	minutesUnit: 'm',
	secondsUnit: 's',
	quickRanges: 'Plages rapides',
	quickRangeNames: ['5–20 s', '30 s–3 min', '1–10 min', '10–30 min'],
	rangeHint:
		'La même plage que le minuteur aléatoire du premier onglet : changez-la ici ou là-bas. Une durée est tirée entre les deux à chaque démarrage.',
	customName: 'Nom personnalisé (facultatif)',
	customPlaceholder: 'Personnalisé',
	length: 'Durée (1 s à 24 h)',
	hours: 'Heures',
	minutes: 'Minutes',
	seconds: 'Secondes',
	quickLengths: 'Durées rapides',
	quickLengthNames: ['30 s', '1 min', '5 min', '10 min', '15 min', '30 min', '1 h', '2 h'],
	category: 'Catégorie',
	note: 'Note',
	notePlaceholder: 'Facultatif. Vous pourrez aussi ajouter des notes plus tard dans le journal.',
	start: 'Démarrer',
	savePreset: 'Enregistrer comme favori',
	presets: 'Favoris',
	startPreset: (name) => `Démarrer ${name}`,
	removePreset: (name) => `Retirer le favori ${name}`,
	errors: {
		tooShort: 'Réglez au moins 1 seconde.',
		tooLong: 'Un minuteur dure au plus 24 heures.',
		tooMany:
			"Vous pouvez lancer jusqu'à 20 minuteurs à la fois. Terminez-en ou annulez-en un d'abord.",
		tooManyPresets: "Vous pouvez garder jusqu'à 24 favoris. Retirez-en un d'abord."
	},
	runningTitle: 'En cours',
	empty:
		'Aucun minuteur en cours. Démarrez-en un plus haut ou touchez un favori. Plusieurs peuvent tourner à la fois.',
	randomTitle: 'Minuteur aléatoire',
	fromCoinPage: 'de la page pièce',
	secretLength: 'durée secrète',
	running: 'En cours',
	paused: 'En pause',
	done: 'Terminé',
	doneBig: 'Terminé !',
	of: (length) => `sur ${length}`,
	estDone: (at) => `Fin vers ${time(at, 'fr')}`,
	finishedAt: (at) => `Terminé à ${time(at, 'fr')}`,
	rings: (at, otherDay) => `Sonne ${otherDay ? `${weekday(at, 'fr')} ` : ''}à ${time(at, 'fr')}`,
	turnOffAlarm: 'Désactiver cette alarme',
	pause: 'Pause',
	resume: 'Reprendre',
	addMinute: '+1 min',
	cancel: 'Annuler',
	stop: 'Stop',
	dismiss: 'Arrêter',
	again: 'Relancer'
};

export const texts: Words = isFrench ? FR : EN;
