// The words of the page's frame (tabs, Settings card headings), English and French. Data only.
import { isFrench } from '@agoldenhub/page';

const en = {
	tabs: 'aGoldenSpecs',
	specs: 'Specs',
	settings: 'Settings',
	display: 'Display'
};

const fr: typeof en = {
	tabs: 'aGoldenSpecs',
	specs: 'Specs',
	settings: 'Réglages',
	display: 'Affichage'
};

export const texts = isFrench ? fr : en;
