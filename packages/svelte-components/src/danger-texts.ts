// The Danger zone's words, in English and French (the app picks the language). They say "the app", never its name.
const ENGLISH = {
	heading: 'Danger zone',
	show: 'Show',
	hide: 'Hide',
	why: 'Reset the app or uninstall it without anything else installed. Press a button 3 times, then the app asks once more.',
	reset: 'Reset the app',
	resetWhy:
		'Every setting goes back to how it was on the first start, and what the app keeps (sign-ins, lists, history) is deleted. Files you saved stay.',
	uninstall: 'Uninstall',
	uninstallWhy:
		'Closes the app and deletes it from this device. Its settings stay in case you install it again. Files you saved stay.',
	uninstallAll: 'Uninstall and delete its settings',
	uninstallAllWhy: 'Like Uninstall, and its settings folder is deleted too. Files you saved stay.',
	uninstallAndroid: 'Uninstall',
	uninstallAndroidWhy:
		'Android asks you to confirm, then removes the app and what it keeps. Files you saved (Documents or the folder you picked) stay.',
	pressMore: (count: number) => `Press ${count} more time${count === 1 ? '' : 's'}`,
	failed: "That didn't work: "
};

const FRENCH = {
	heading: 'Zone de danger',
	show: 'Afficher',
	hide: 'Masquer',
	why: "Pour remettre l'app à zéro ou la désinstaller sans autre programme. Chaque bouton s'appuie 3 fois, puis l'app demande encore une fois.",
	reset: "Réinitialiser l'app",
	resetWhy:
		"Remet tous les réglages comme au premier démarrage et efface ce que l'app garde (connexions, listes, historique). Vos fichiers enregistrés restent.",
	uninstall: 'Désinstaller',
	uninstallWhy:
		"Ferme l'app et la supprime de cet appareil. Vos réglages restent au cas où vous la réinstallez. Vos fichiers enregistrés restent.",
	uninstallAll: 'Désinstaller et effacer ses réglages',
	uninstallAllWhy:
		'Comme Désinstaller, et efface aussi son dossier de réglages. Vos fichiers enregistrés restent.',
	uninstallAndroid: 'Désinstaller',
	uninstallAndroidWhy:
		"Android demande de confirmer, puis supprime l'app et ce qu'elle garde. Vos fichiers enregistrés (Documents ou le dossier choisi) restent.",
	pressMore: (count: number) =>
		count === 1 ? 'Appuyez encore 1 fois' : `Appuyez encore ${count} fois`,
	failed: "Ça n'a pas marché : "
};

export type DangerTexts = typeof ENGLISH;

export const dangerTexts = (french: boolean): DangerTexts => (french ? FRENCH : ENGLISH);
