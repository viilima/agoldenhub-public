// The words of the best copy's card, the list of copies, the large view and saving, English and French. Data only.
import { isFrench } from '@agoldenhub/page';
import type { EngineId } from '#lib/components/options/index.js';
import type { MatchKind } from '#lib/match/index.js';
import type { BestView, EmptyMessage, SizeTag } from './model.js';

const fr1 = (n: number): string => n.toFixed(1).replace('.', ',');

const en = {
	sortSize: 'Sorted by size',
	sortMatch: 'Sorted by closest match',
	sortTitle: 'Change the order',
	headline: {
		soFar: 'Biggest so far',
		found: 'Biggest copy found',
		noneYet: 'No bigger copy yet. The biggest match:',
		noneFound: 'No bigger copy was found. The biggest match:'
	} satisfies Record<BestView['headline'], string>,
	gain: (t: SizeTag): string =>
		t.key === 'times'
			? `${t.times.toFixed(1)}× wider and taller than yours`
			: t.key === 'more'
				? `${t.pct}% more pixels than yours`
				: '',
	bestNote: {
		soft: 'This copy looks enlarged from a smaller one (little fine detail), so it may not be sharper than yours.',
		softBigger:
			'A bigger file was found too, but it looks blown up from a small copy, so this one is the pick. It is in the list below.'
	} satisfies Record<NonNullable<BestView['note']>, string>,
	saveIt: 'Save it',
	saved: 'Saved ✓',
	showFolder: 'Show in folder',
	openPage: 'Open its page',
	open: 'Open',
	copyLink: 'Copy link',
	save: 'Save',
	page: 'Page',
	link: 'Link',
	linkTitle: "Copy the picture's link",
	look: 'Show it large',
	via: (from: string): string => `via ${from}`,
	tag: (t: SizeTag): string =>
		t.key === 'times'
			? `×${t.times.toFixed(1)} bigger`
			: t.key === 'more'
				? `+${t.pct}% pixels`
				: t.key === 'smaller'
					? 'smaller'
					: 'same size',
	kinds: {
		same: 'Same picture',
		mirror: 'Same, mirrored',
		wider: 'Wider: yours is cut from this',
		edited: 'Edited copy',
		part: 'A part of yours'
	} satisfies Record<MatchKind, string>,
	enlargedTag: 'Enlarged?',
	enlargedTitle: 'No more detail than a smaller copy would have: it may have been blown up.',
	empty: (m: EmptyMessage, name: (engine: EngineId) => string): string => {
		if (m.key === 'ask') {
			return "A search engine wants to check you're a person. Press Open to answer on its chip above, then Retry.";
		}
		if (m.key === 'failed') {
			const refused = m.refused
				.map((r) => `${name(r.engine)} refused the search (error ${r.status}). `)
				.join('');
			return `${refused}The search engines didn't give anything this time. Press Open on one to see its page, or try again in a moment.`;
		}
		return `No copy of this picture was found${m.small ? '.' : ' that is at least as big as yours.'}${m.deeper ? ' Settings has a deeper search.' : ''}`;
	},
	saving: 'Saving…',
	saveFailed: (why: string): string => `Couldn't save it: ${why}. Use Open and save it from there.`,
	refusedDownload: 'the site refused the download',
	savedAs: (name: string, folder: string): string =>
		`Saved${name ? `: ${name}` : ''}${folder ? ` (${folder})` : ''}`
};

const fr: typeof en = {
	sortSize: 'Triées par taille',
	sortMatch: 'Triées par ressemblance',
	sortTitle: "Changer l'ordre",
	headline: {
		soFar: "La plus grande jusqu'ici",
		found: 'La plus grande copie trouvée',
		noneYet: 'Pas encore de copie plus grande. La plus grande trouvée :',
		noneFound: "Aucune copie plus grande n'a été trouvée. La plus grande trouvée :"
	},
	gain: (t: SizeTag): string =>
		t.key === 'times'
			? `${fr1(t.times)}× plus large et plus haute que la vôtre`
			: t.key === 'more'
				? `${t.pct} % de pixels en plus que la vôtre`
				: '',
	bestNote: {
		soft: "Cette copie semble agrandie à partir d'une plus petite (peu de détails fins) : elle n'est peut-être pas plus nette que la vôtre.",
		softBigger:
			"Un fichier plus grand a aussi été trouvé, mais il semble agrandi à partir d'une petite copie : c'est donc celle-ci qui est choisie. Il est dans la liste ci-dessous."
	},
	saveIt: "L'enregistrer",
	saved: 'Enregistrée ✓',
	showFolder: 'Afficher dans le dossier',
	openPage: 'Ouvrir sa page',
	open: 'Ouvrir',
	copyLink: 'Copier le lien',
	save: 'Enregistrer',
	page: 'Page',
	link: 'Lien',
	linkTitle: "Copier le lien de l'image",
	look: 'Afficher en grand',
	via: (from: string): string => `via ${from}`,
	tag: (t: SizeTag): string =>
		t.key === 'times'
			? `×${fr1(t.times)} plus grande`
			: t.key === 'more'
				? `+${t.pct} % de pixels`
				: t.key === 'smaller'
					? 'plus petite'
					: 'même taille',
	kinds: {
		same: 'Même image',
		mirror: 'Même image, en miroir',
		wider: 'Plus large : la vôtre en est découpée',
		edited: 'Copie modifiée',
		part: 'Une partie de la vôtre'
	},
	enlargedTag: 'Agrandie ?',
	enlargedTitle: "Pas plus de détails qu'une copie plus petite : elle a peut-être été agrandie.",
	empty: (m: EmptyMessage, name: (engine: EngineId) => string): string => {
		if (m.key === 'ask') {
			return 'Un moteur de recherche veut vérifier que vous êtes humain. Appuyez sur Ouvrir sur sa pastille ci-dessus pour répondre, puis sur Réessayer.';
		}
		if (m.key === 'failed') {
			const refused = m.refused
				.map((r) => `${name(r.engine)} a refusé la recherche (erreur ${r.status}). `)
				.join('');
			return `${refused}Les moteurs de recherche n'ont rien donné cette fois. Appuyez sur Ouvrir sur l'un d'eux pour voir sa page, ou réessayez dans un moment.`;
		}
		return `Aucune copie de cette image n'a été trouvée${m.small ? '.' : ' qui soit au moins aussi grande que la vôtre.'}${m.deeper ? ' Les réglages proposent une recherche plus approfondie.' : ''}`;
	},
	saving: 'Enregistrement…',
	saveFailed: (why: string): string =>
		`Impossible de l'enregistrer : ${why}. Utilisez Ouvrir et enregistrez-la depuis là.`,
	refusedDownload: 'le site a refusé le téléchargement',
	savedAs: (name: string, folder: string): string =>
		`Enregistrée${name ? ` : ${name}` : ''}${folder ? ` (${folder})` : ''}`
};

export const texts = isFrench ? fr : en;
