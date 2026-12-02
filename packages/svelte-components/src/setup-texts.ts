// The words of the start setup and of its Settings card (the app picks the language).
const FRENCH = {
	title: 'Configuration de départ',
	runAgain: 'Refaire la configuration de départ',
	runAgainWhy: 'Passe en revue tous les réglages, un groupe à la fois.',
	skip: 'Passer la configuration',
	back: 'Retour',
	next: 'Suivant',
	done: 'Terminer',
	welcome: 'Bienvenue dans ',
	updated:
		"Si vous venez de mettre l'app à jour, vos réglages sont gardés tels quels : ces écrans les montrent comme ils sont maintenant.",
	hello:
		"Quelques écrans passent en revue tous les réglages, un groupe à la fois. Changez ce que vous voulez, ou laissez tout comme c'est : rien ne change si vous ne le changez pas.",
	again:
		'Vous pourrez refaire cette configuration en tout temps : Réglages → Configuration de départ.',
	step: 'Étape ',
	of: ' sur ',
	allSet: 'Tout est prêt',
	allSetWhy: 'Vos choix sont enregistrés. Tout se change plus tard dans Réglages.',
	start: 'Commencer',
	general: 'Général'
};

const ENGLISH = {
	title: 'Start setup',
	runAgain: 'Run the start setup again',
	runAgainWhy: 'Goes through every setting again, one group at a time.',
	skip: 'Skip the start setup',
	back: 'Back',
	next: 'Next',
	done: 'Done',
	welcome: 'Welcome to ',
	updated:
		'If you just updated from an older version, your settings are kept as they are: these screens show them as they are now.',
	hello:
		'A few screens go through every setting, one group at a time. Change what you want, or leave everything as it is: nothing changes unless you change it.',
	again: 'You can run this again any time: Settings → Start setup.',
	step: 'Step ',
	of: ' of ',
	allSet: 'All set',
	allSetWhy: 'Your choices are saved. Everything can be changed later in Settings.',
	start: 'Start',
	general: 'General'
};

export type SetupTexts = typeof ENGLISH;

export const setupTexts = (french: boolean): SetupTexts => (french ? FRENCH : ENGLISH);
