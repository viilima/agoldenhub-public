// The words of the page's frame (the tabs), English and French. Data only.
import { isFrench } from '@agoldenhub/page';
import type { Tab } from '#lib/state/index.js';

const en = {
	tabs: 'aGoldenFinder',
	tab: { find: 'Find', hist: 'History', set: 'Settings' } satisfies Record<Tab, string>
};

const fr: typeof en = {
	tabs: 'aGoldenFinder',
	tab: { find: 'Chercher', hist: 'Historique', set: 'Réglages' }
};

export const texts = isFrench ? fr : en;
