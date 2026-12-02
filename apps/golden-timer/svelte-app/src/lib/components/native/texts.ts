// The words the native feature shows or hands the host, English and French. Its Settings rows are in
// components/settings/texts.ts.
import { isFrench } from '#lib/texts.js';

interface Words {
	/** the random timer's name on the alarm notification, when its log entry has none */
	randomTimer: string;
	/** the warning on the alarms card */
	notificationsOff: string;
	turnOnNotifications: string;
}

const EN: Words = {
	randomTimer: 'Random timer',
	notificationsOff:
		"Notifications are off for aGoldenTimer, so alarms can't ring while the app is closed or the phone is locked.",
	turnOnNotifications: 'Turn on notifications'
};

const FR: Words = {
	randomTimer: 'Minuteur aléatoire',
	notificationsOff:
		"Les notifications sont désactivées pour aGoldenTimer : les alarmes ne peuvent pas sonner quand l'app est fermée ou le téléphone verrouillé.",
	turnOnNotifications: 'Activer les notifications'
};

export const texts: Words = isFrench ? FR : EN;
