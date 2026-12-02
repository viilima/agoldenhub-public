// The words of the report, English and French. Data only.
import { isFrench } from '@agoldenhub/page';

const en = {
	levels: ['Minimal', 'General', 'Detailed', 'Highly detailed'] as readonly string[],
	levelsLabel: 'How much detail',
	thisDevice: 'This device',
	scanAgain: 'Scan again',
	reading: "Reading this device's hardware…",
	readingAgain: "Reading this device's hardware (once more)…",
	nothingTwice: 'Nothing came back from the scan, twice. Press Scan again in a moment.',
	failed: (why: string) => `The scan failed: ${why}`,
	copy: 'Copy',
	copied: 'Copied',
	notCopied: "Couldn't copy",
	search: 'Search ↗',
	searchTitle: 'Search the web for it',
	makerLink: (maker: string) => `${maker} ↗`,
	makerTitle: (maker: string) => `Its page on ${maker}'s website`,
	preview: 'This browser',
	previewKind: 'Browser preview',
	previewParts: { cpu: 'Processor', gpu: 'Graphics', display: 'Displays' },
	previewFields: { threads: 'Threads', renderer: 'Renderer', resolution: 'Resolution' },
	previewNames: { cpu: 'Processor', screen: 'Screen' }
};

const fr: typeof en = {
	levels: ['Minimal', 'Général', 'Détaillé', 'Très détaillé'],
	levelsLabel: 'Niveau de détail',
	thisDevice: 'Cet appareil',
	scanAgain: 'Analyser à nouveau',
	reading: 'Lecture du matériel de cet appareil…',
	readingAgain: 'Lecture du matériel de cet appareil (encore une fois)…',
	nothingTwice:
		"L'analyse n'a rien renvoyé, deux fois. Appuyez sur Analyser à nouveau dans un instant.",
	failed: (why: string) => `L'analyse a échoué : ${why}`,
	copy: 'Copier',
	copied: 'Copié',
	notCopied: 'Copie impossible',
	search: 'Rechercher ↗',
	searchTitle: 'Le rechercher sur le web',
	makerLink: (maker: string) => `${maker} ↗`,
	makerTitle: (maker: string) => `Sa page sur le site de ${maker}`,
	preview: 'Ce navigateur',
	previewKind: 'Aperçu dans le navigateur',
	previewParts: { cpu: 'Processeur', gpu: 'Graphismes', display: 'Écrans' },
	previewFields: { threads: 'Threads', renderer: 'Rendu', resolution: 'Résolution' },
	previewNames: { cpu: 'Processeur', screen: 'Écran' }
};

export const texts = isFrench ? fr : en;
