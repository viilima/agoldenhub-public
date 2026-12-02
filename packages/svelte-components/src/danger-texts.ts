// The Danger zone's words (@agoldenhub/i18n messages `danger_*`). They say "the app", never its name.
import { type Locale, m } from '@agoldenhub/i18n';

/** the words in the language on screen, or in `locale` */
export function dangerTexts(locale?: Locale) {
	const options = locale ? { locale } : {};
	return {
		heading: m.danger_heading({}, options),
		show: m.danger_show({}, options),
		hide: m.danger_hide({}, options),
		why: m.danger_why({}, options),
		reset: m.danger_reset({}, options),
		resetWhy: m.danger_resetWhy({}, options),
		uninstall: m.danger_uninstall({}, options),
		uninstallWhy: m.danger_uninstallWhy({}, options),
		uninstallAll: m.danger_uninstallAll({}, options),
		uninstallAllWhy: m.danger_uninstallAllWhy({}, options),
		uninstallAndroid: m.danger_uninstallAndroid({}, options),
		uninstallAndroidWhy: m.danger_uninstallAndroidWhy({}, options),
		failed: m.danger_failed({}, options),
		pressMore: (count: number) => m.danger_pressMore({ count }, options)
	};
}

export type DangerTexts = ReturnType<typeof dangerTexts>;
