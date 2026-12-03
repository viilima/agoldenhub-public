import { isFrench } from '@agoldenhub/page';

/** the words of the hub bar and of its Settings card */
export const hubBarTexts = isFrench
	? {
			get: 'Obtenir aGoldenHub',
			more: 'Autres apps aGolden',
			hide: 'Cacher la barre (Paramètres pour la remettre)',
			heading: 'aGoldenHub',
			why: 'aGoldenHub garde toutes vos apps aGolden au même endroit : installer, versions et mises à jour.',
			show: "Montrer la barre aGoldenHub en bas de l'app",
			showWhy: "Elle passe d'une app aGolden à l'autre, avec le bouton pour obtenir aGoldenHub."
		}
	: {
			get: 'Get aGoldenHub',
			more: 'More aGolden apps',
			hide: 'Hide the bar (Settings brings it back)',
			heading: 'aGoldenHub',
			why: 'aGoldenHub keeps all your aGolden apps in one place: installing, versions and updates.',
			show: 'Show the aGoldenHub bar at the bottom of the app',
			showWhy: 'It goes through the other aGolden apps, with the button to get aGoldenHub.'
		};
