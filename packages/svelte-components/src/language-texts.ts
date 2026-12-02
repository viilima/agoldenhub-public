// The language list's words (LanguagePicker, LanguageCard; @agoldenhub/i18n messages `language_*`). Each language's
// own name is never translated: it is in LANGUAGE_NAMES.
import { type Locale, m } from '@agoldenhub/i18n';

/** the words in the language on screen, or in `locale` */
export function languageTexts(locale?: Locale) {
	const options = locale ? { locale } : {};
	return {
		heading: m.language_heading({}, options),
		/** the first choice, by the system the page runs on */
		sameAs: {
			windows: m.language_sameAsWindows({}, options),
			computer: m.language_sameAsComputer({}, options),
			phone: m.language_sameAsPhone({}, options)
		},
		search: m.language_search({}, options),
		searchLabel: m.language_searchLabel({}, options),
		none: m.language_none({}, options)
	};
}

export type LanguageTexts = ReturnType<typeof languageTexts>;

/** which system "the same as" names: Android is the phone, Windows by its name, anything else the computer */
export function systemKind(userAgent: string): keyof LanguageTexts['sameAs'] {
	if (/Android/i.test(userAgent)) return 'phone';
	return /Windows/i.test(userAgent) ? 'windows' : 'computer';
}

/** lower case, without accents: "Français" is found by "francais" */
export const fold = (text: string): string =>
	text
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '');
