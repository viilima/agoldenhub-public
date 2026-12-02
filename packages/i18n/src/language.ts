// Which language the page shows: the one the user picked (saved on this device), else the system's (Electron and the
// Android WebView pass on the OS's languages as navigator.languages), else English. Read once per page load: changing
// it saves the choice and reloads the page, so every text is read again in the new language.
import { read, remove, write } from '@agoldenhub/page';
import {
	baseLocale,
	extractLocaleFromNavigator,
	getLocale,
	type Locale,
	locales,
	toLocale
} from './paraglide/runtime.js';

/** the language the user picked, a locale code ('fr'); missing: the same as the system */
export const LANGUAGE_KEY = 'ag-lang';
/** '1' once the user was shown the language list (the released start setup's key) */
export const LANGUAGE_ASKED_KEY = 'ag-lang-asked';

/** what the user can pick: a language, or "the same as the system" */
export type LanguageChoice = Locale | 'system';

/** each language's name in its own language (what the list shows) and in English (what the search also finds) */
export const LANGUAGE_NAMES = {
	en: { own: 'English', english: 'English' },
	fr: { own: 'Français', english: 'French' }
} as const satisfies Record<Locale, { own: string; english: string }>;

/** more than one language to pick from (the language list shows only then) */
export const hasLanguageChoice = (locales as readonly string[]).length > 1;

/** the language the user picked, when it is one this page has */
export const savedLocale = (): Locale | undefined => toLocale(read(LANGUAGE_KEY) ?? undefined);

/** the language the system asks for, when this page has it (or a variant of it: fr-CA → fr), else English */
export const systemLocale = (): Locale => extractLocaleFromNavigator() ?? baseLocale;

/** what the user picked: a language, or 'system' */
export const chosenLanguage = (): LanguageChoice => savedLocale() ?? 'system';

/** the language on screen: picked, else the system's, else English */
export const currentLocale = (): Locale => getLocale();

export interface ChooseOptions {
	/** called just before the page reloads (the start setup notes where to carry on) */
	beforeReload?: () => void;
	/** reloads the page (tests pass their own) */
	reload?: () => void;
}

/**
 * Saves the choice. When it changes the language on screen the page reloads, so every text is read again in it;
 * answers whether it does.
 */
export function chooseLanguage(choice: LanguageChoice, options: ChooseOptions = {}): boolean {
	const before = currentLocale();
	if (choice === 'system') remove(LANGUAGE_KEY);
	else write(LANGUAGE_KEY, choice);
	const after = choice === 'system' ? systemLocale() : choice;
	if (after === before) return false;
	options.beforeReload?.();
	if (options.reload) options.reload();
	else location.reload();
	return true;
}

/** The first paint (each page's boot module): <html lang> says the language on screen. */
export function paintLanguage(): void {
	document.documentElement.lang = currentLocale();
}

/** The start setup's language screen was shown (kept like the released apps, which asked once). */
export function markLanguageAsked(): void {
	write(LANGUAGE_ASKED_KEY, '1');
}
