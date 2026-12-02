// The words of the desktop app's window and tray rows (TrayRows; @agoldenhub/i18n messages `tray_*`).
import { type Locale, m } from '@agoldenhub/i18n';

/** the words in the language on screen, or in `locale` */
export function trayTexts(locale?: Locale) {
	const options = locale ? { locale } : {};
	return {
		min: m.tray_min({}, options),
		minWhy: m.tray_minWhy({}, options),
		close: m.tray_close({}, options),
		closeWhy: m.tray_closeWhy({}, options),
		ask: m.tray_ask({}, options),
		askWhy: m.tray_askWhy({}, options),
		start: m.tray_start({}, options),
		startWhy: m.tray_startWhy({}, options),
		folder: m.tray_folder({}, options),
		open: m.tray_open({}, options)
	};
}

export type TrayTexts = ReturnType<typeof trayTexts>;
