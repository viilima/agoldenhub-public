// The save folder's words, English and French. Data only.
import { isFrench } from '@agoldenhub/page';

/** the error codes the host can answer with (docs/host-bridge.md), and an answer naming no folder */
type FailCode = 'picker' | 'permission' | 'not-allowed' | 'write' | 'unreadable';

const en = {
	heading: 'Where files are saved',
	hint: "Saved reports go to this folder. When you change it, you're asked whether the files already saved move too.",
	hintAndroid:
		"Pick any folder on the phone or the SD card. When you change it, you're asked whether the files already saved move too.",
	change: 'Change…',
	useDefault: 'Use the default',
	picked: 'Files are now saved in the folder you picked.',
	reset: 'Files are now saved in the default folder.',
	/** after picked / reset: how many saved files went along ('' for none) */
	moved: (n: number) =>
		n === 0
			? ''
			: n === 1
				? ' 1 saved file moved there too.'
				: ` ${n} saved files moved there too.`,
	/** after moved: how many couldn't move ('' for none) */
	notMoved: (n: number) =>
		n === 0
			? ''
			: n === 1
				? " 1 file couldn't be moved and stays where it was."
				: ` ${n} files couldn't be moved and stay where they were.`,
	failed: (why: string) => `The folder couldn't be changed: ${why}`,
	failCodes: {
		picker: "the folder picker couldn't open.",
		permission: "the app wasn't allowed to use that folder.",
		'not-allowed': "the app isn't allowed to use that folder.",
		write: "the folder couldn't be written to.",
		unreadable: "the app's answer couldn't be read."
	} satisfies Record<FailCode, string>
};

const fr: typeof en = {
	heading: 'Où les fichiers sont enregistrés',
	hint: 'Les rapports enregistrés vont dans ce dossier. Quand vous le changez, on vous demande si les fichiers déjà enregistrés le suivent.',
	hintAndroid:
		'Choisissez n’importe quel dossier du téléphone ou de la carte SD. Quand vous le changez, on vous demande si les fichiers déjà enregistrés le suivent.',
	change: 'Changer…',
	useDefault: 'Dossier par défaut',
	picked: 'Les fichiers sont maintenant enregistrés dans le dossier choisi.',
	reset: 'Les fichiers sont maintenant enregistrés dans le dossier par défaut.',
	moved: (n: number) =>
		n === 0
			? ''
			: n === 1
				? ' 1 fichier enregistré y a aussi été déplacé.'
				: ` ${n} fichiers enregistrés y ont aussi été déplacés.`,
	notMoved: (n: number) =>
		n === 0
			? ''
			: n === 1
				? " 1 fichier n'a pas pu être déplacé et reste où il était."
				: ` ${n} fichiers n'ont pas pu être déplacés et restent où ils étaient.`,
	failed: (why: string) => `Le dossier n'a pas pu être changé : ${why}`,
	failCodes: {
		picker: "le sélecteur de dossier n'a pas pu s'ouvrir.",
		permission: "l'application n'a pas eu le droit d'utiliser ce dossier.",
		'not-allowed': "l'application n'a pas le droit d'utiliser ce dossier.",
		write: "impossible d'écrire dans ce dossier.",
		unreadable: "la réponse de l'application n'a pas pu être lue."
	}
};

export const texts = isFrench ? fr : en;
