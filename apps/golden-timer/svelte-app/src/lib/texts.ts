// The words of the app's frame (its tabs), English and French. Each feature keeps its own words in its texts.ts.
import type { TabName } from '#lib/state/index.js';

import { isFrench } from '@agoldenhub/page';

/** for each feature's texts.ts */
export { isFrench };

const TAB_LABELS = {
	en: { flip: 'Coin, dice & random timer', timers: 'Timers & log', set: 'Settings' },
	fr: { flip: 'Pièce, dés et minuteur aléatoire', timers: 'Minuteurs et journal', set: 'Réglages' }
} as const satisfies Record<'en' | 'fr', Record<TabName, string>>;

export const tabLabels: Record<TabName, string> = isFrench ? TAB_LABELS.fr : TAB_LABELS.en;
export const tabsLabel = isFrench ? 'Pages' : 'Pages';
