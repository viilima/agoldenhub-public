// The words of the search settings, English and French. Data only.
import { isFrench } from '@agoldenhub/page';
import type { DepthId, EngineId } from './data.js';

const en = {
	whereHeading: 'Where to look',
	whereHint: 'None is on at first: switch on the search engines your picture may be sent to.',
	engines: {
		yandex: { name: 'Yandex', hint: 'Often the best at listing other sizes of the same picture.' },
		google: {
			name: 'Google Lens',
			hint: 'The widest index; good at finding the pages a picture sits on.'
		},
		bing: { name: 'Bing', hint: 'Lists pages that hold the picture, with their sizes.' },
		tineye: { name: 'TinEye', hint: 'Exact copies only, sorted by size.' },
		saucenao: { name: 'SauceNAO', hint: 'Drawings, anime and game art.' },
		iqdb: { name: 'IQDB', hint: 'Anime and art boards.' }
	} satisfies Record<EngineId, { name: string; hint: string }>,
	howHeading: 'How to look',
	pages: {
		title: 'Look inside the pages that show it',
		hint: 'Opens the pages the search engines point to and checks the pictures on them. Slower, and it finds the most originals. Off: only pictures the engines link to directly.'
	},
	loose: {
		title: 'Include cropped and edited matches',
		hint: 'Also lists pictures your copy was cut out of, mirrored ones, and ones with text or borders added. Off: only the same picture.'
	},
	small: { title: 'Show smaller copies too', hint: 'Off: only copies at least as large as yours.' },
	auto: {
		title: 'Start searching right away',
		hint: 'As soon as a picture is dropped or pasted. Off: press Find the biggest.'
	},
	depth: 'How far to look',
	depths: { quick: 'Quick', normal: 'Normal', deep: 'Deep' } satisfies Record<DepthId, string>,
	depthHint: (imgs: number, pages: number) =>
		`Checks up to ${imgs} pictures and opens up to ${pages} pages. Deeper takes longer.`,
	savingHeading: 'Saving',
	save: {
		title: 'Save the best one by itself when the search ends',
		hint: 'Into the folder below.'
	}
};

const fr: typeof en = {
	whereHeading: 'Où chercher',
	whereHint:
		"Aucun n'est activé au départ : activez les moteurs de recherche auxquels votre image peut être envoyée.",
	engines: {
		yandex: {
			name: 'Yandex',
			hint: "Souvent le meilleur pour lister d'autres tailles de la même image."
		},
		google: {
			name: 'Google Lens',
			hint: "L'index le plus large ; trouve bien les pages où l'image se trouve."
		},
		bing: { name: 'Bing', hint: "Liste les pages qui contiennent l'image, avec leurs tailles." },
		tineye: { name: 'TinEye', hint: 'Copies exactes seulement, triées par taille.' },
		saucenao: { name: 'SauceNAO', hint: 'Dessins, anime et art de jeux.' },
		iqdb: { name: 'IQDB', hint: "Anime et sites d'art." }
	},
	howHeading: 'Comment chercher',
	pages: {
		title: "Regarder dans les pages qui l'affichent",
		hint: "Ouvre les pages indiquées par les moteurs et vérifie leurs images. Plus lent, et trouve le plus d'originaux. Désactivé : seulement les images vers lesquelles les moteurs renvoient."
	},
	loose: {
		title: 'Inclure les versions recadrées et modifiées',
		hint: 'Liste aussi les images dont votre copie a été découpée, les images en miroir, et celles avec du texte ou des bords ajoutés. Désactivé : seulement la même image.'
	},
	small: {
		title: 'Montrer aussi les copies plus petites',
		hint: 'Désactivé : seulement les copies au moins aussi grandes que la vôtre.'
	},
	auto: {
		title: 'Lancer la recherche tout de suite',
		hint: 'Dès qu’une image est déposée ou collée. Désactivé : appuyez sur Trouver la plus grande.'
	},
	depth: 'Jusqu’où chercher',
	depths: { quick: 'Rapide', normal: 'Normal', deep: 'Approfondi' },
	depthHint: (imgs: number, pages: number) =>
		`Vérifie jusqu’à ${imgs} images et ouvre jusqu’à ${pages} pages. Plus loin, c’est plus long.`,
	savingHeading: 'Enregistrement',
	save: {
		title: 'Enregistrer la meilleure toute seule à la fin de la recherche',
		hint: 'Dans le dossier ci-dessous.'
	}
};

export const texts = isFrench ? fr : en;
