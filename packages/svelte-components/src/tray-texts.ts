// The words of the desktop app's window and tray rows (TrayRows), in English and French (the app picks the language).
const ENGLISH = {
	min: 'Minimize to the system tray',
	minWhy: 'The minimize button hides the window next to the clock.',
	close: 'Close to the system tray',
	closeWhy: 'The X hides the window instead of quitting; quit from the icon next to the clock.',
	ask: 'Ask before quitting',
	askWhy: "The X (when it doesn't close to the tray) and Quit ask first.",
	start: 'Start when I sign in',
	startWhy: 'Starts hidden next to the clock when you sign in to this computer.',
	folder: "This app's folder",
	open: 'Open'
};

const FRENCH: typeof ENGLISH = {
	min: 'Réduire dans la zone de notification',
	minWhy: "Le bouton Réduire cache la fenêtre près de l'horloge.",
	close: 'Fermer dans la zone de notification',
	closeWhy: "Le X cache la fenêtre au lieu de quitter ; quittez depuis l'icône près de l'horloge.",
	ask: 'Demander avant de quitter',
	askWhy: "Le X (quand il ne ferme pas dans la zone de notification) et Quitter demandent d'abord.",
	start: "Démarrer à l'ouverture de session",
	startWhy: "Démarre caché près de l'horloge quand vous ouvrez une session sur cet ordinateur.",
	folder: "Le dossier de l'app",
	open: 'Ouvrir'
};

export type TrayTexts = typeof ENGLISH;

export const trayTexts = (french: boolean): TrayTexts => (french ? FRENCH : ENGLISH);
