// The words of the page's frame (tabs, the line under the title), English and French. Data only.
import { isFrench } from '#lib/state/language.js';

const en = {
	make: 'Make',
	settings: 'Settings',
	tabs: 'aGoldenNoise',
	lead: 'Makes one long noise file that loops with no gap or click. Put it on a USB key and let your speakers play it on repeat.',
	display: 'Display',
	preview: 'Preview'
};

const fr: typeof en = {
	make: 'Créer',
	settings: 'Réglages',
	tabs: 'aGoldenNoise',
	lead: 'Crée un long fichier de bruit qui boucle sans coupure ni clic. Mettez-le sur une clé USB et laissez vos enceintes le jouer en boucle.',
	display: 'Affichage',
	preview: 'Aperçu'
};

export const texts = isFrench ? fr : en;
