// The words of Settings → Display (DisplayCard), in English and French (the app picks the language).
import type { ThemeName } from '@agoldenhub/page';

const ENGLISH = {
	heading: 'Display',
	textSize: 'Text size',
	textSizeHint:
		'Click the percentage to go back to 100%. On a PC, Ctrl + mouse wheel also changes it.',
	smaller: 'Smaller text',
	bigger: 'Bigger text',
	resetSize: 'Back to 100%',
	theme: 'Theme',
	themeHint: 'AMOLED is pure black: on a phone screen those pixels switch off.',
	themes: { dark: 'Dark', light: 'Light', amoled: 'AMOLED' } satisfies Record<ThemeName, string>
};

const FRENCH: DisplayTexts = {
	heading: 'Affichage',
	textSize: 'Taille du texte',
	textSizeHint:
		'Cliquez sur le pourcentage pour revenir à 100 %. Sur un PC, Ctrl + molette la change aussi.',
	smaller: 'Texte plus petit',
	bigger: 'Texte plus grand',
	resetSize: 'Revenir à 100 %',
	theme: 'Thème',
	themeHint: "AMOLED est noir pur : sur un écran de téléphone, ces pixels s'éteignent.",
	themes: { dark: 'Sombre', light: 'Clair', amoled: 'AMOLED' }
};

export type DisplayTexts = typeof ENGLISH;

export const displayTexts = (french: boolean): DisplayTexts => (french ? FRENCH : ENGLISH);
