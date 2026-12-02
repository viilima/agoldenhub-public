// The other aGolden apps the hub bar goes through, and aGoldenHub's own page: data (the earlier apps' list, the same
// in every app). Each icon is a 40 px PNG, inlined into the page by its build.
import hub from './icons/agoldenhub.png';
import timer from './icons/agoldentimer.png';
import finder from './icons/agoldenfinder.png';
import converter from './icons/agoldenconverter.png';
import gif from './icons/agoldengif.png';
import specs from './icons/agoldenspecs.png';
import capture from './icons/agoldencapture.png';
import noise from './icons/agoldennoise.png';
import meme from './icons/agoldenmeme.png';
import reaction from './icons/agoldenreaction.png';
import editor from './icons/agoldeneditor.png';
import diagnose from './icons/agoldendiagnose.png';
import storage from './icons/agoldenstorage.png';

export interface BarApp {
	readonly name: string;
	/** one line about it, English and French */
	readonly en: string;
	readonly fr: string;
	readonly icon: string;
}

/** where "Get aGoldenHub" goes */
export const HUB_URL = 'https://github.com/SirGoldenTaco/agoldenhub-public';
export const HUB_ICON = hub;

export const BAR_APPS: readonly BarApp[] = [
	{
		name: 'aGoldenTimer',
		en: 'Timers and coin flips',
		fr: 'Minuteries et pile ou face',
		icon: timer
	},
	{
		name: 'aGoldenFinder',
		en: 'Finds the biggest, sharpest copy of a picture',
		fr: "Trouve la copie la plus grande et nette d'une image",
		icon: finder
	},
	{
		name: 'aGoldenConverter',
		en: 'Converts any file into another type',
		fr: "Convertit n'importe quel fichier dans un autre format",
		icon: converter
	},
	{
		name: 'aGoldenGIF',
		en: 'Smooth, small GIFs from videos and links',
		fr: 'Des GIF fluides et légers à partir de vidéos et de liens',
		icon: gif
	},
	{
		name: 'aGoldenSpecs',
		en: 'A full spec report of your device',
		fr: 'Un rapport complet sur votre appareil',
		icon: specs
	},
	{
		name: 'aGoldenCapture',
		en: 'Screenshots and screen recordings',
		fr: "Captures et enregistrements d'écran",
		icon: capture
	},
	{
		name: 'aGoldenNoise',
		en: 'Long brown, pink or white noise files that loop',
		fr: 'De longs fichiers de bruit brun, rose ou blanc en boucle',
		icon: noise
	},
	{
		name: 'aGoldenMeme',
		en: 'Memes from popular templates or your own pictures',
		fr: 'Des mèmes à partir de modèles connus ou de vos images',
		icon: meme
	},
	{
		name: 'aGoldenReaction',
		en: 'Finds the perfect reaction GIF or picture',
		fr: "Trouve le GIF ou l'image de réaction parfaite",
		icon: reaction
	},
	{
		name: 'aGoldenEditor',
		en: 'A video editor with a timeline and an export queue',
		fr: "Un montage vidéo avec ligne de temps et file d'exports",
		icon: editor
	},
	{
		name: 'aGoldenDiagnose',
		en: 'Finds out why your games crash',
		fr: 'Trouve pourquoi vos jeux plantent',
		icon: diagnose
	},
	{
		name: 'aGoldenStorage',
		en: 'What takes room on your drives, and cleaning it up',
		fr: 'Ce qui prend de la place sur vos disques, et le ménage',
		icon: storage
	}
];
