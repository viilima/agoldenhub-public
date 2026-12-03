// The words of the sound's code, English and French. Data only.
import { isFrench } from '@agoldenhub/page';

const en = {
	label: 'Sound code',
	why: 'This code is the whole sound. Paste one here to get its settings back.',
	copy: 'Copy code',
	load: 'Load it',
	hint: "That code is this exact sound. Copy it to keep or share it, and paste one here to get its settings back. A custom sound's file is named after it, so the code is also in the file name.",
	copied: 'Code copied',
	copyByHand: "Couldn't copy: the code is selected, copy it by hand.",
	loaded: 'Sound loaded from its code',
	notACode: "That isn't a sound code (or it has a typo)."
};

const fr: typeof en = {
	label: 'Code du son',
	why: 'Ce code est le son entier. Collez-en un ici pour retrouver ses réglages.',
	copy: 'Copier le code',
	load: 'Le charger',
	hint: "Ce code est exactement ce son. Copiez-le pour le garder ou le partager, et collez-en un ici pour retrouver ses réglages. Le fichier d'un son personnalisé porte son nom, donc le code est aussi dans le nom du fichier.",
	copied: 'Code copié',
	copyByHand: 'Copie impossible : le code est sélectionné, copiez-le à la main.',
	loaded: 'Son chargé depuis son code',
	notACode: "Ce n'est pas un code de son (ou il a une faute de frappe)."
};

export const texts = isFrench ? fr : en;
