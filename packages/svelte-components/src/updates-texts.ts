// The Updates card's words (@agoldenhub/i18n messages `updates_*`).
import { type Locale, m } from '@agoldenhub/i18n';

/** the words in the language on screen, or in `locale` */
export function updatesTexts(locale?: Locale) {
	const options = locale ? { locale } : {};
	return {
		heading: m.updates_heading({}, options),
		installNow: m.updates_installNow({}, options),
		installNowWhy: m.updates_installNowWhy({}, options),
		installedVersion: m.updates_installedVersion({}, options),
		forceWhy: m.updates_forceWhy({}, options),
		check: m.updates_check({}, options),
		force: m.updates_force({}, options),
		confirmForce: m.updates_confirmForce({}, options),
		busy: m.updates_busy({}, options),
		answerAtTop: m.updates_answerAtTop({}, options),
		failed: m.updates_failed({}, options)
	};
}

export type UpdatesTexts = ReturnType<typeof updatesTexts>;
