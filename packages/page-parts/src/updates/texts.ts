// The words of the update line and of the Updates card's own row, English and French. Data only; the app's name is
// passed in. Moved from aGoldenNoise's page.
import { isFrench } from '@agoldenhub/page';

/** what an update can fail with that has its own words (the host's codes, and the page's own) */
export type UpdateErrorCode =
	| 'no-token'
	| 'network'
	| 'permission'
	| 'not-portable'
	| 'no-asset'
	| 'checksum'
	| 'bad-answer'
	| 'write';

const en = (app: string) => ({
	checkOnOpen: 'Check for updates when the app opens',
	checkOnOpenWhy: 'Off: the app goes online only when you press something.',
	checking: 'Checking…',
	pull: 'Pull down to check for updates',
	release: 'Release to check for updates',
	/** the name bar's button while it checks, then how it went */
	buttonBusy: 'Checking for updates…',
	buttonUpToDate: '✓ Up to date',
	buttonFailed: "Couldn't check",
	/** the line at the bottom of the page */
	footer: (v: string) => `v${v}`,
	footerAndroid: (v: string) => `v${v} · pull down to check for updates`,
	footerWeb: 'Preview',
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
		permission: `Allow installs from ${app}, then try again.`,
		'not-portable': 'Updates only work from the downloaded .exe.',
		'no-asset': "The new version isn't ready yet. Try again in a minute.",
		checksum: "The download didn't match the file GitHub lists, so it wasn't used. Try again.",
		'bad-answer': "GitHub's answer couldn't be read. Try again later.",
		write: "Couldn't save the update (disk full or file locked)."
	} satisfies Record<UpdateErrorCode, string>,
	failed: (code: string) => `Couldn't check for updates (${code}).`
});

const fr = (app: string): ReturnType<typeof en> => ({
	checkOnOpen: "Rechercher les mises à jour à l'ouverture",
	checkOnOpenWhy: "Désactivé : l'app ne va en ligne que lorsque vous appuyez sur quelque chose.",
	checking: 'Recherche…',
	pull: 'Tirez vers le bas pour rechercher les mises à jour',
	release: 'Relâchez pour rechercher les mises à jour',
	buttonBusy: 'Recherche en cours…',
	buttonUpToDate: '✓ À jour',
	buttonFailed: 'Vérification impossible',
	footer: (v: string) => `v${v}`,
	footerAndroid: (v: string) => `v${v} · tirez vers le bas pour rechercher les mises à jour`,
	footerWeb: 'Aperçu',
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
		permission: `Autorisez les installations depuis ${app}, puis réessayez.`,
		'not-portable': "Les mises à jour ne fonctionnent qu'avec le .exe téléchargé.",
		'no-asset': "La nouvelle version n'est pas encore prête. Réessayez dans une minute.",
		checksum:
			"Le téléchargement ne correspond pas au fichier listé par GitHub, il n'a pas été utilisé. Réessayez.",
		'bad-answer': 'La réponse de GitHub est illisible. Réessayez plus tard.',
		write: "Impossible d'enregistrer la mise à jour (disque plein ou fichier verrouillé)."
	},
	failed: (code: string) => `Impossible de rechercher les mises à jour (${code}).`
});

/** the words for `app` (its name, as in "Allow installs from aGoldenNoise") in the page's language */
export const updateLineTexts = (app: string): ReturnType<typeof en> => (isFrench ? fr : en)(app);
