// The words of the Settings page, English and French. The theme names are the hub's.
import { isFrench } from '#lib/texts.js';
import type { ThemeName } from '@agoldenhub/page';
import type { SoundOrder } from '#lib/components/timesup/index.js';
import type { SkipReason } from './actions.js';

/** a setting's name and the explanation under it */
interface Row {
	title: string;
	hint: string;
}

interface Words {
	/** card headings */
	randomCard: string;
	timesUpCard: string;
	runningCard: string;
	logCard: string;
	displayCard: string;
	windowCard: string;
	/** switches */
	hide: Row;
	repeat: Row;
	auto: Row;
	flash: Row;
	/** the host's switches, shown only when it offers them */
	front: Row;
	vibrateOnly: Row;
	awake: Row;
	watchdog: Row;
	bubble: Row;
	groupDay: Row;
	notes: Row;
	/** alarm sounds */
	sounds: Row;
	addSounds: string;
	addSoundsFull: (max: number) => string;
	test: string;
	stopTest: string;
	soundList: string;
	ringsNext: string;
	moveUp: (name: string) => string;
	moveDown: (name: string) => string;
	ringNext: string;
	ringNextLabel: (name: string) => string;
	removeSound: (name: string) => string;
	notAdded: (skipped: string) => string;
	skipped: Record<SkipReason, (name: string, max: number) => string>;
	order: Row;
	orders: Record<SoundOrder, string>;
	/** alarm volume */
	volume: Row;
	/** Android, under the alarm volume */
	volumeAndroid: string;
	percent: (value: number) => string;
	/** display */
	textSize: Row;
	smaller: string;
	bigger: string;
	resetSize: string;
	theme: Row;
	themes: Record<ThemeName, string>;
}

const EN: Words = {
	randomCard: 'Random timer',
	timesUpCard: "When time's up",
	runningCard: 'While a timer runs',
	logCard: 'Log',
	displayCard: 'Display',
	windowCard: 'Window',
	hide: {
		title: 'Keep the time secret',
		hint: 'The random timer and countdowns show ??:??.'
	},
	repeat: {
		title: 'Auto-repeat the random timer',
		hint: 'A few seconds after it rings, a new random time starts.'
	},
	auto: {
		title: 'Start the random timer automatically when I win the coin flip or dice roll',
		hint: "Off: you're taken to the timer and press Start when you are ready."
	},
	flash: {
		title: "Flash the whole screen when time's up",
		hint: 'As well as the sound, the screen flashes until you dismiss it.'
	},
	front: {
		title: 'Pop up on top when the alarm rings',
		hint: 'The window shows, maximized and in front of the others, until you dismiss it. Flash does it too.'
	},
	vibrateOnly: {
		title: 'Vibrate-only alarm notification',
		hint: 'When the app is closed or the phone is locked, the alarm vibrates without a sound.'
	},
	awake: {
		title: 'Keep the screen awake while a timer runs',
		hint: "The screen doesn't dim or lock while a timer counts down and the app is in front."
	},
	watchdog: {
		title: "Reopen the app if it's closed while a timer runs",
		hint: 'If the phone closes the app while a timer counts down, it opens again.'
	},
	bubble: {
		title: 'Floating bubble',
		hint: 'A small bubble over other apps shows the time left; a tap stops the timer. Android asks to allow it first.'
	},
	groupDay: {
		title: 'Group the log by day',
		hint: 'The log shows a heading for each day.'
	},
	notes: {
		title: 'Show notes',
		hint: 'The note boxes on timers, in the log and when making a custom timer. Hiding them keeps your notes.'
	},
	sounds: {
		title: 'Alarm sounds',
		hint: 'Your own sound files, up to 3 MB each (they loop). With none, the built-in beeps ring.'
	},
	addSounds: 'Add sounds',
	addSoundsFull: (max) => `Up to ${max} sounds`,
	test: '▶ Test',
	stopTest: '■ Stop',
	soundList: 'Alarm sounds, in play order',
	ringsNext: 'rings next',
	moveUp: (name) => `Earlier in the list: ${name}`,
	moveDown: (name) => `Later in the list: ${name}`,
	ringNext: 'Next',
	ringNextLabel: (name) => `Ring this one next: ${name}`,
	removeSound: (name) => `Remove this sound: ${name}`,
	notAdded: (skipped) => `Not added: ${skipped}.`,
	skipped: {
		full: (name, max) => `${name} (up to ${max} sounds)`,
		tooBig: (name) => `${name} (over 3 MB: pick a shorter clip, it loops)`,
		unreadable: (name) => `${name} (couldn't be read)`
	},
	order: {
		title: 'Play them',
		hint: 'Each time an alarm rings it uses the next sound: down the list, or a random one (never the same one twice in a row). ▶ Test plays the one that rings next.'
	},
	orders: { order: 'In order', random: 'In random order' },
	volume: {
		title: 'Alarm volume',
		hint: 'For the beeps and your sounds. A change is heard at once, even while it rings.'
	},
	volumeAndroid:
		"When the app is closed or the phone is locked, Android rings at the phone's alarm volume.",
	percent: (value) => `${value}%`,
	textSize: {
		title: 'Text size',
		hint: 'Click the percentage to go back to 100%. On a PC, Ctrl + mouse wheel also changes it.'
	},
	smaller: 'Smaller text',
	bigger: 'Bigger text',
	resetSize: 'Back to 100%',
	theme: {
		title: 'Theme',
		hint: 'AMOLED is pure black: on a phone screen those pixels switch off.'
	},
	themes: { dark: 'Dark', light: 'Light', amoled: 'AMOLED' }
};

const FR: Words = {
	randomCard: 'Minuteur aléatoire',
	timesUpCard: 'Quand le temps est écoulé',
	runningCard: "Pendant qu'un minuteur tourne",
	logCard: 'Journal',
	displayCard: 'Affichage',
	windowCard: 'Fenêtre',
	hide: {
		title: 'Garder le temps secret',
		hint: 'Le minuteur aléatoire et les comptes à rebours affichent ??:??.'
	},
	repeat: {
		title: 'Relancer le minuteur aléatoire automatiquement',
		hint: 'Quelques secondes après la sonnerie, un nouveau temps au hasard démarre.'
	},
	auto: {
		title: 'Démarrer le minuteur aléatoire quand je gagne à pile ou face ou au dé',
		hint: 'Désactivé : vous passez au minuteur et appuyez sur Démarrer quand vous êtes prêt.'
	},
	flash: {
		title: "Faire clignoter tout l'écran quand le temps est écoulé",
		hint: "En plus du son, l'écran clignote jusqu'à ce que vous l'arrêtiez."
	},
	front: {
		title: "Passer au premier plan quand l'alarme sonne",
		hint: "La fenêtre s'affiche, agrandie et devant les autres, jusqu'à ce que vous l'arrêtiez. Le clignotement le fait aussi."
	},
	vibrateOnly: {
		title: "Notification d'alarme en vibreur seul",
		hint: "Quand l'app est fermée ou le téléphone verrouillé, l'alarme vibre sans son."
	},
	awake: {
		title: "Garder l'écran allumé pendant qu'un minuteur tourne",
		hint: "L'écran ne s'assombrit pas et ne se verrouille pas pendant un compte à rebours, tant que l'app est au premier plan."
	},
	watchdog: {
		title: "Rouvrir l'app si elle est fermée pendant qu'un minuteur tourne",
		hint: "Si le téléphone ferme l'app pendant un compte à rebours, elle se rouvre."
	},
	bubble: {
		title: 'Bulle flottante',
		hint: "Une petite bulle au-dessus des autres apps affiche le temps restant ; un appui arrête le minuteur. Android demande d'abord l'autorisation."
	},
	groupDay: {
		title: 'Regrouper le journal par jour',
		hint: 'Le journal affiche un titre pour chaque jour.'
	},
	notes: {
		title: 'Afficher les notes',
		hint: "Les champs de note des minuteurs, du journal et de la création d'un minuteur. Les masquer garde vos notes."
	},
	sounds: {
		title: "Sons d'alarme",
		hint: 'Vos propres fichiers son, 3 Mo maximum chacun (ils tournent en boucle). Sans eux, les bips intégrés sonnent.'
	},
	addSounds: 'Ajouter des sons',
	addSoundsFull: (max) => `${max} sons maximum`,
	test: '▶ Tester',
	stopTest: '■ Arrêter',
	soundList: "Sons d'alarme, dans l'ordre de lecture",
	ringsNext: 'sonne ensuite',
	moveUp: (name) => `Plus tôt dans la liste : ${name}`,
	moveDown: (name) => `Plus tard dans la liste : ${name}`,
	ringNext: 'Suivant',
	ringNextLabel: (name) => `Faire sonner celui-ci ensuite : ${name}`,
	removeSound: (name) => `Retirer ce son : ${name}`,
	notAdded: (skipped) => `Non ajouté : ${skipped}.`,
	skipped: {
		full: (name, max) => `${name} (${max} sons maximum)`,
		tooBig: (name) =>
			`${name} (plus de 3 Mo : choisissez un extrait plus court, il tourne en boucle)`,
		unreadable: (name) => `${name} (illisible)`
	},
	order: {
		title: 'Les jouer',
		hint: "À chaque alarme, le son suivant est utilisé : dans l'ordre de la liste, ou un au hasard (jamais deux fois de suite le même). ▶ Tester joue celui qui sonne ensuite."
	},
	orders: { order: 'Dans l’ordre', random: 'Au hasard' },
	volume: {
		title: "Volume de l'alarme",
		hint: "Pour les bips et vos sons. Un changement s'entend tout de suite, même pendant la sonnerie."
	},
	volumeAndroid:
		"Quand l'app est fermée ou le téléphone verrouillé, Android sonne au volume d'alarme du téléphone.",
	percent: (value) => `${value} %`,
	textSize: {
		title: 'Taille du texte',
		hint: 'Cliquez sur le pourcentage pour revenir à 100 %. Sur un PC, Ctrl + molette la change aussi.'
	},
	smaller: 'Texte plus petit',
	bigger: 'Texte plus grand',
	resetSize: 'Revenir à 100 %',
	theme: {
		title: 'Thème',
		hint: "AMOLED est noir pur : sur un écran de téléphone, ces pixels s'éteignent."
	},
	themes: { dark: 'Sombre', light: 'Clair', amoled: 'AMOLED' }
};

export const texts: Words = isFrench ? FR : EN;
