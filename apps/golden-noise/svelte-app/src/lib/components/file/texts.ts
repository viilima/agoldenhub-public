// The words of Length, File type and Create the file, English and French. Data only.
import { isFrench } from '#lib/state/language.js';

/** what making a file can fail with that has its own words (the host's save codes, and the page's own) */
export type FileErrorCode = 'full' | 'toobig' | 'write' | 'open' | 'picker' | 'mp3';

const en = {
	length: 'Length',
	other: 'Other:',
	hours: 'hours',
	hoursPlaceholder: 'hours',
	h: ' h',
	about: ' · about ',
	fileType: 'File type',
	formats: { 'mp3-128': 'MP3', 'mp3-192': 'MP3 high quality', wav: 'WAV' },
	mp3Hint: 'MP3 plays on nearly anything with a USB port.',
	mp3HighHint:
		' High quality is a bigger file; for deep noise you are unlikely to hear the difference.',
	wavHint:
		'WAV is the untouched sound but very large. Most speakers and TVs play MP3 from USB; not all play WAV.',
	wavTooBig: (max: number) =>
		`A WAV this long is over 4 GB, more than a WAV file (or most USB keys) can hold. Pick MP3, or ${max} h or less.`,
	create: (name: string) => `Create the ${name} noise file`,
	working: 'Working…',
	cancel: 'Cancel',
	noHost: 'Making a file needs the aGoldenNoise app (Windows, Linux or Android).',
	making: 'Making the noise…',
	mp3: (pct: number) => `Turning it into MP3… ${pct}%`,
	pack: 'Packing…',
	writing: (pct: number) => `Writing the file… ${pct}%`,
	done: (path: string, length: string, size: string) =>
		`Done: ${path} (${length}, ${size}). Set your speakers to repeat one track.`,
	show: 'Show it in its folder',
	stopped: 'Stopped. Nothing was saved.',
	nothingSaved: ' Nothing was saved.',
	errors: {
		full: 'The drive is full.',
		toobig:
			"This drive can't hold a file that big (USB keys in FAT32 stop at 4 GB). Pick MP3 or a shorter length.",
		write: "Couldn't write to that place. Is the USB key still plugged in?",
		open: "Couldn't create the file there.",
		picker: "Couldn't open the file picker.",
		mp3: "Couldn't load the MP3 encoder."
	} satisfies Record<FileErrorCode, string>,
	failed: 'Something went wrong while making the file.',
	safeBass: (cut: number, setting: string) =>
		`No speakers added: the bass is cut below ${cut} Hz (not ${setting}) so it can't overheat your speakers. Add your speakers in Settings → Speakers for limits made for them, or turn this off there.`,
	off: 'off'
};

const fr: typeof en = {
	length: 'Durée',
	other: 'Autre :',
	hours: 'heures',
	hoursPlaceholder: 'heures',
	h: ' h',
	about: ' · environ ',
	fileType: 'Type de fichier',
	formats: { 'mp3-128': 'MP3', 'mp3-192': 'MP3 haute qualité', wav: 'WAV' },
	mp3Hint: 'Le MP3 se lit sur presque tout ce qui a un port USB.',
	mp3HighHint:
		' La haute qualité donne un fichier plus gros ; pour un bruit grave, la différence ne s’entend guère.',
	wavHint:
		'Le WAV est le son intact mais très lourd. La plupart des enceintes et télés lisent le MP3 sur USB ; pas toutes le WAV.',
	wavTooBig: (max: number) =>
		`Un WAV aussi long dépasse 4 Go, plus qu’un fichier WAV (ou la plupart des clés USB) ne peut contenir. Choisissez MP3, ou ${max} h au plus.`,
	create: (name: string) => `Créer le fichier de bruit ${name}`,
	working: 'En cours…',
	cancel: 'Annuler',
	noHost: 'Créer un fichier demande l’app aGoldenNoise (Windows, Linux ou Android).',
	making: 'Création du bruit…',
	mp3: (pct: number) => `Conversion en MP3… ${pct} %`,
	pack: 'Assemblage…',
	writing: (pct: number) => `Écriture du fichier… ${pct} %`,
	done: (path: string, length: string, size: string) =>
		`Terminé : ${path} (${length}, ${size}). Réglez vos enceintes pour répéter une piste.`,
	show: 'Afficher dans son dossier',
	stopped: 'Arrêté. Rien n’a été enregistré.',
	nothingSaved: ' Rien n’a été enregistré.',
	errors: {
		full: 'Le disque est plein.',
		toobig:
			'Ce disque ne peut pas contenir un fichier aussi gros (les clés USB en FAT32 s’arrêtent à 4 Go). Choisissez MP3 ou une durée plus courte.',
		write: 'Impossible d’écrire à cet endroit. La clé USB est-elle toujours branchée ?',
		open: 'Impossible de créer le fichier à cet endroit.',
		picker: 'Impossible d’ouvrir le sélecteur de fichier.',
		mp3: 'Impossible de charger l’encodeur MP3.'
	},
	failed: 'Un problème est survenu pendant la création du fichier.',
	safeBass: (cut: number, setting: string) =>
		`Aucune enceinte ajoutée : les graves sont coupés sous ${cut} Hz (au lieu de ${setting}) pour ne pas faire chauffer vos enceintes. Ajoutez vos enceintes dans Réglages → Enceintes pour des limites faites pour elles, ou désactivez ceci là-bas.`,
	off: 'désactivé'
};

export const texts = isFrench ? fr : en;
