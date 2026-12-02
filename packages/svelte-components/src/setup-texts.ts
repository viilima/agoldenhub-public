// The words of the start setup and of its Settings card (@agoldenhub/i18n messages `setup_*`).
import { type Locale, m } from '@agoldenhub/i18n';

/** the words in the language on screen, or in `locale` */
export function setupTexts(locale?: Locale) {
	const options = locale ? { locale } : {};
	return {
		title: m.setup_title({}, options),
		runAgain: m.setup_runAgain({}, options),
		runAgainWhy: m.setup_runAgainWhy({}, options),
		skip: m.setup_skip({}, options),
		back: m.setup_back({}, options),
		next: m.setup_next({}, options),
		done: m.setup_done({}, options),
		welcome: m.setup_welcome({}, options),
		updated: m.setup_updated({}, options),
		hello: m.setup_hello({}, options),
		again: m.setup_again({}, options),
		step: m.setup_step({}, options),
		of: m.setup_of({}, options),
		allSet: m.setup_allSet({}, options),
		allSetWhy: m.setup_allSetWhy({}, options),
		start: m.setup_start({}, options),
		general: m.setup_general({}, options)
	};
}

export type SetupTexts = ReturnType<typeof setupTexts>;
