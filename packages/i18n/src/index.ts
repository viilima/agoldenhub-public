// The way in to this package: the words of every aGolden page (`m`, Paraglide JS messages compiled from messages/) and
// which language the page shows. Everything goes through this file, so the "custom-saved" strategy below is defined
// before any message is read.
import { savedLocale } from './language.js';
import { defineCustomClientStrategy } from './paraglide/runtime.js';

// the first step of the strategy (scripts/compile.mjs): the language the user picked. The choice is saved by
// chooseLanguage, never by Paraglide, which would otherwise save the system's language as if it had been picked.
defineCustomClientStrategy('custom-saved', {
	getLocale: savedLocale,
	setLocale: () => {}
});

export { m } from './paraglide/messages.js';
export { baseLocale, type Locale, locales } from './paraglide/runtime.js';
export {
	type ChooseOptions,
	chooseLanguage,
	chosenLanguage,
	currentLocale,
	hasLanguageChoice,
	LANGUAGE_ASKED_KEY,
	LANGUAGE_KEY,
	LANGUAGE_NAMES,
	type LanguageChoice,
	markLanguageAsked,
	paintLanguage,
	savedLocale,
	systemLocale
} from './language.js';
