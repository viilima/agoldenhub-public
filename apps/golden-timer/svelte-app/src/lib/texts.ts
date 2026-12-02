// The words of the app's frame (its tabs), English and French. Each feature keeps its own words in its texts.ts.
// They are still en/fr objects, not @agoldenhub/i18n messages yet; the language is i18n's, so it is the same as every
// shared component's (the picked one, else the system's, else English).
import { currentLocale } from '@agoldenhub/i18n';
import type { TabName } from '#lib/state/index.js';

/** for each feature's texts.ts: the language on screen is French */
export const isFrench = currentLocale() === 'fr';

const TAB_LABELS = {
	en: { flip: 'Coin, dice & random timer', timers: 'Timers & log', set: 'Settings' },
	fr: { flip: 'Pièce, dés et minuteur aléatoire', timers: 'Minuteurs et journal', set: 'Réglages' }
} as const satisfies Record<'en' | 'fr', Record<TabName, string>>;

export const tabLabels: Record<TabName, string> = isFrench ? TAB_LABELS.fr : TAB_LABELS.en;
export const tabsLabel = isFrench ? 'Pages' : 'Pages';
