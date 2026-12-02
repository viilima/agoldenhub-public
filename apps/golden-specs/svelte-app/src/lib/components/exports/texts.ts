// The words of the saving buttons, their messages and the auto-save setting, English and French. Data only. (The
// files themselves stay English: presets.ts.)
import { isFrench } from '@agoldenhub/page';

const en = {
	saveBoth: 'Save as JPEG + TXT',
	saveBothTitle:
		'A picture of all the hardware at this level, and the same report as text with a link to each part',
	summary: 'Quick summary picture',
	summaryTitle: 'One phone-sized picture with the headline of each part, made to be posted',
	saving: 'Saving…',
	saved: (names: string, where: string) => `Saved: ${names} in ${where}.`,
	savedAuto: (names: string, where: string) => `Saved automatically: ${names} in ${where}.`,
	savedSummary: (name: string, where: string) => `Saved the quick summary: ${name} in ${where}.`,
	and: ' and ',
	downloads: 'your downloads',
	saveFolder: 'the save folder',
	failed: (why: string) => `Couldn't save it: ${why}`,
	notOpened: (why: string) => `Couldn't open it: ${why}`,
	/** the hosts' error codes (docs/host-bridge.md), in words */
	errors: {
		write: "the file couldn't be written.",
		'not-allowed': 'that file is outside the save folder.',
		canvas: "this browser couldn't draw the picture.",
		open: "the system couldn't open it."
	},
	openPicture: 'Open the picture',
	openText: 'Open the text',
	share: 'Share the picture',
	openFolder: 'Open folder',
	heading: 'Saved reports',
	autoSave: 'Save a report by itself when something changed',
	autoSaveHint:
		'When the app opens and the hardware differs from the last saved report, it saves one (JPEG + TXT).'
};

const fr: typeof en = {
	saveBoth: 'Enregistrer en JPEG + TXT',
	saveBothTitle:
		'Une image de tout le matériel à ce niveau, et le même rapport en texte avec un lien vers chaque pièce',
	summary: 'Image résumé rapide',
	summaryTitle:
		"Une image au format téléphone avec l'essentiel de chaque pièce, faite pour être publiée",
	saving: 'Enregistrement…',
	saved: (names: string, where: string) => `Enregistré : ${names} dans ${where}.`,
	savedAuto: (names: string, where: string) =>
		`Enregistré automatiquement : ${names} dans ${where}.`,
	savedSummary: (name: string, where: string) =>
		`Résumé rapide enregistré : ${name} dans ${where}.`,
	and: ' et ',
	downloads: 'vos téléchargements',
	saveFolder: "le dossier d'enregistrement",
	failed: (why: string) => `Enregistrement impossible : ${why}`,
	notOpened: (why: string) => `Ouverture impossible : ${why}`,
	errors: {
		write: "le fichier n'a pas pu être écrit.",
		'not-allowed': "ce fichier est hors du dossier d'enregistrement.",
		canvas: "ce navigateur n'a pas pu dessiner l'image.",
		open: "le système n'a pas pu l'ouvrir."
	},
	openPicture: "Ouvrir l'image",
	openText: 'Ouvrir le texte',
	share: "Partager l'image",
	openFolder: 'Ouvrir le dossier',
	heading: 'Rapports enregistrés',
	autoSave: 'Enregistrer un rapport tout seul quand quelque chose a changé',
	autoSaveHint:
		"Quand l'application s'ouvre et que le matériel diffère du dernier rapport enregistré, elle en enregistre un (JPEG + TXT)."
};

export const texts = isFrench ? fr : en;
