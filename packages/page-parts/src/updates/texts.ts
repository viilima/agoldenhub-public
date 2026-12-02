// The words of the update line and its Settings card, English and French. Data only; `permission` names the app.

/** what an update can fail with that has its own words (the host's codes, and the page's own) */
export type UpdateErrorCode =
	'no-token' | 'network' | 'permission' | 'not-portable' | 'no-asset' | 'write';

const en = (appName: string) => ({
	checkOnOpen: 'Check for updates when the app opens',
	checkOnOpenWhy: 'Off: the app goes online only when you press something.',
	checking: 'Checking…',
	upToDate: (v: string) => `You have the latest version (v${v}).`,
	updateTo: (v: string) => `Update to v${v}`,
	downloading: 'Downloading…',
	downloadingPct: (pct: number) => `Downloading… ${pct}%`,
	restarting: 'Restarting…',
	androidInstall: 'Tap Install when Android asks.',
	noUpdate: "This copy can't install updates.",
	errors: {
		'no-token': "This build can't check for updates.",
		network: "Couldn't reach GitHub. Check your connection and try again.",
		permission: `Allow installs from ${appName}, then try again.`,
		'not-portable': 'Updates only work from the downloaded .exe.',
		'no-asset': "The new version isn't ready yet. Try again in a minute.",
		write: "Couldn't save the update (disk full or file locked)."
	} satisfies Record<UpdateErrorCode, string>,
	failed: (code: string) => `Couldn't check for updates (${code}).`
});

export type UpdateTexts = ReturnType<typeof en>;

const fr = (appName: string): UpdateTexts => ({
	checkOnOpen: "Rechercher les mises à jour à l'ouverture",
	checkOnOpenWhy: "Désactivé : l'app ne va en ligne que lorsque vous appuyez sur quelque chose.",
	checking: 'Recherche…',
	upToDate: (v: string) => `Vous avez la dernière version (v${v}).`,
	updateTo: (v: string) => `Mettre à jour vers v${v}`,
	downloading: 'Téléchargement…',
	downloadingPct: (pct: number) => `Téléchargement… ${pct} %`,
	restarting: 'Redémarrage…',
	androidInstall: 'Touchez Installer quand Android le demande.',
	noUpdate: 'Cette copie ne peut pas installer de mises à jour.',
	errors: {
		'no-token': 'Cette version ne peut pas rechercher de mises à jour.',
		network: 'Impossible de joindre GitHub. Vérifiez la connexion et réessayez.',
		permission: `Autorisez les installations depuis ${appName}, puis réessayez.`,
		'not-portable': "Les mises à jour ne fonctionnent qu'avec le .exe téléchargé.",
		'no-asset': "La nouvelle version n'est pas encore prête. Réessayez dans une minute.",
		write: "Impossible d'enregistrer la mise à jour (disque plein ou fichier verrouillé)."
	},
	failed: (code: string) => `Impossible de rechercher les mises à jour (${code}).`
});

/** the words for `appName` (as written: 'aGoldenNoise'), in French when `french` */
export const updateTexts = (appName: string, french: boolean): UpdateTexts =>
	french ? fr(appName) : en(appName);
