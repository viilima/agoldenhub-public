// The Updates card's words, in English and French (the app picks the language).
const FRENCH = {
	heading: 'Mises à jour',
	installNow: "Installer tout de suite quand j'appuie sur Rechercher les mises à jour",
	installNowWhy:
		"Activé : une nouvelle version trouvée par votre recherche s'installe aussitôt. Désactivé : l'app dit seulement ce qu'elle a trouvé et attend que vous appuyiez sur Mettre à jour.",
	installedVersion: 'Version installée : ',
	forceWhy:
		"Forcer réinstalle la toute dernière version, même si c'est déjà celle-ci (utile quand une mise à jour est restée bloquée).",
	check: 'Rechercher les mises à jour',
	force: 'Forcer la mise à jour',
	confirmForce: 'Toucher encore pour réinstaller',
	busy: 'Un instant…',
	answerAtTop: "La réponse s'affiche en haut de la fenêtre.",
	failed: "Ça n'a pas marché : "
};

const ENGLISH = {
	heading: 'Updates',
	installNow: 'Install right away when I press Check for updates',
	installNowWhy:
		'On: a new version found by a check you start yourself installs at once. Off: the app only says what it found and waits for you to press Update.',
	installedVersion: 'You have ',
	forceWhy:
		"Force update downloads the newest version and installs it again, even when it's the one you have (handy when an update got stuck).",
	check: 'Check for updates',
	force: 'Force update',
	confirmForce: 'Tap again to reinstall it',
	busy: 'One moment…',
	answerAtTop: 'The answer shows at the top of the window.',
	failed: "That didn't work: "
};

export type UpdatesTexts = typeof ENGLISH;

export const updatesTexts = (french: boolean): UpdatesTexts => (french ? FRENCH : ENGLISH);
