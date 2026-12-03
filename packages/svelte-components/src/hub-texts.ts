// The words of Settings → aGoldenHub (HubCard) and the bar (HubBar), in English and French (the app picks the
// language). They never name the app they are in.
const ENGLISH = {
	heading: 'aGoldenHub',
	why: 'aGoldenHub keeps all your aGolden apps in one place: installing, versions and updates.',
	get: 'Get aGoldenHub',
	more: 'More aGolden apps',
	hide: 'Hide the bar (Settings brings it back)',
	bar: 'Show the aGoldenHub bar at the bottom of the app',
	barWhy: 'It goes through the other aGolden apps, with the button to get aGoldenHub.'
};

const FRENCH: HubTexts = {
	heading: 'aGoldenHub',
	why: 'aGoldenHub garde toutes vos apps aGolden au même endroit : installer, versions et mises à jour.',
	get: 'Obtenir aGoldenHub',
	more: 'Autres apps aGolden',
	hide: 'Cacher la barre (Paramètres pour la remettre)',
	bar: "Montrer la barre aGoldenHub en bas de l'app",
	barWhy: "Elle passe d'une app aGolden à l'autre, avec le bouton pour obtenir aGoldenHub."
};

export type HubTexts = typeof ENGLISH;

export const hubTexts = (french: boolean): HubTexts => (french ? FRENCH : ENGLISH);
