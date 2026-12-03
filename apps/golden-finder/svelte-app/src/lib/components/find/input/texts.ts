// The words of taking in a picture (the drop area, the link field, their errors), English and French. Data only.
import { isFrench } from '@agoldenhub/page';

const en = {
	dropTitle: 'Drop a picture here',
	dropHint:
		'A repost, a screenshot, a cropped or edited copy, or a link to one. aGoldenFinder looks for the biggest, sharpest copy on the web.',
	choose: 'Choose a picture',
	paste: 'Paste',
	linkPlaceholder: "…or paste the picture's link (or the post's link)",
	linkLabel: "The picture's link",
	linkGo: 'Find',
	linkGoLabel: 'Find this link',
	notPicture: "That file isn't a picture this app can open.",
	tooSmall: 'That picture is too small to look up.',
	notPrepared: "That picture couldn't be prepared for the search engines.",
	notLink: "That doesn't look like a link.",
	opening: 'Opening the link…',
	noPictureAtLink:
		'No picture could be read from that link. Save the picture and drop it here instead.',
	emptyClipboard: 'There is no picture or link on the clipboard.'
};

const fr: typeof en = {
	dropTitle: 'Déposez une image ici',
	dropHint:
		"Un repost, une capture d'écran, une copie recadrée ou modifiée, ou un lien vers l'une d'elles. aGoldenFinder cherche la copie la plus grande et la plus nette sur le web.",
	choose: 'Choisir une image',
	paste: 'Coller',
	linkPlaceholder: "…ou collez le lien de l'image (ou de la publication)",
	linkLabel: "Le lien de l'image",
	linkGo: 'Chercher',
	linkGoLabel: 'Chercher ce lien',
	notPicture: "Ce fichier n'est pas une image que l'application peut ouvrir.",
	tooSmall: 'Cette image est trop petite pour être cherchée.',
	notPrepared: "Cette image n'a pas pu être préparée pour les moteurs de recherche.",
	notLink: 'Ceci ne ressemble pas à un lien.',
	opening: 'Ouverture du lien…',
	noPictureAtLink:
		"Aucune image n'a pu être lue à ce lien. Enregistrez l'image et déposez-la ici à la place.",
	emptyClipboard: "Il n'y a ni image ni lien dans le presse-papiers."
};

export const texts = isFrench ? fr : en;
