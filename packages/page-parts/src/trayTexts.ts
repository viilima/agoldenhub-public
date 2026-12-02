// The words of the desktop window/tray rows (TrayRows.svelte), English and French.

/** a switch's title and the explanation under it */
interface Row {
	title: string;
	hint: string;
}

export interface TrayTexts {
	min: Row;
	close: Row;
	ask: Row;
	/** only for an app that offers starting at sign-in */
	start: Row;
	folder: string;
	open: string;
}

const ENGLISH: TrayTexts = {
	min: {
		title: 'Minimize to the system tray',
		hint: 'The minimize button hides the window next to the clock.'
	},
	close: {
		title: 'Close to the system tray',
		hint: 'The X hides the window instead of quitting; quit from the icon next to the clock.'
	},
	ask: {
		title: 'Ask before quitting',
		hint: "The X (when it doesn't close to the tray) and Quit ask first."
	},
	start: {
		title: 'Start when I sign in',
		hint: 'Starts hidden next to the clock when you sign in to this computer.'
	},
	folder: "This app's folder",
	open: 'Open'
};

const FRENCH: TrayTexts = {
	min: {
		title: 'Réduire dans la zone de notification',
		hint: "Le bouton Réduire cache la fenêtre à côté de l'horloge."
	},
	close: {
		title: 'Fermer dans la zone de notification',
		hint: "Le X cache la fenêtre au lieu de quitter ; on quitte depuis l'icône à côté de l'horloge."
	},
	ask: {
		title: 'Demander avant de quitter',
		hint: "Le X (quand il ne ferme pas dans la zone de notification) et Quitter demandent d'abord."
	},
	start: {
		title: "Démarrer à l'ouverture de session",
		hint: "Démarre caché à côté de l'horloge quand vous ouvrez une session sur cet ordinateur."
	},
	folder: 'Le dossier de cette app',
	open: 'Ouvrir'
};

export const trayTexts = (french: boolean): TrayTexts => (french ? FRENCH : ENGLISH);
