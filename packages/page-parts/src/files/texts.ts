// The words of Settings → Where files are saved, English and French. Data only.
import { isFrench } from '@agoldenhub/page';

const en = {
	heading: 'Where files are saved',
	hint: "When you change it, you're asked whether the files already saved move too.",
	change: 'Change…',
	reset: 'Use the default',
	open: 'Open',
	moved: (n: number) => (n === 1 ? 'The file moved.' : `${n} files moved.`),
	left: (n: number) =>
		n === 1 ? 'The file already saved stayed where it was.' : `${n} files stayed where they were.`,
	failed: (names: string) => `Couldn't move: ${names}`
};

const fr: typeof en = {
	heading: 'Où les fichiers sont enregistrés',
	hint: 'Quand vous le changez, on vous demande si les fichiers déjà enregistrés suivent.',
	change: 'Changer…',
	reset: 'Par défaut',
	open: 'Ouvrir',
	moved: (n: number) => (n === 1 ? 'Le fichier a été déplacé.' : `${n} fichiers déplacés.`),
	left: (n: number) =>
		n === 1
			? 'Le fichier déjà enregistré est resté à sa place.'
			: `${n} fichiers sont restés à leur place.`,
	failed: (names: string) => `Impossible de déplacer : ${names}`
};

export const filesFolderTexts = isFrench ? fr : en;
