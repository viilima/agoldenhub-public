// The words of Settings → aGoldenHub and the bar, English and French (the released app's). Data only.
import { isFrench } from '#lib/state/language.js';

const en = {
	heading: 'aGoldenHub',
	why: 'aGoldenHub keeps all your aGolden apps in one place: installing, versions and updates.',
	get: 'Get aGoldenHub',
	more: 'More aGolden apps',
	hide: 'Hide the bar (Settings brings it back)',
	bar: 'Show the aGoldenHub bar at the bottom of the app',
	barWhy: 'It goes through the other aGolden apps, with the button to get aGoldenHub.'
};

const fr: typeof en = {
	heading: 'aGoldenHub',
	why: 'aGoldenHub garde toutes vos apps aGolden au même endroit : installer, versions et mises à jour.',
	get: 'Obtenir aGoldenHub',
	more: 'Autres apps aGolden',
	hide: 'Cacher la barre (Paramètres pour la remettre)',
	bar: "Montrer la barre aGoldenHub en bas de l'app",
	barWhy: "Elle passe d'une app aGolden à l'autre, avec le bouton pour obtenir aGoldenHub."
};

export const texts = isFrench ? fr : en;
