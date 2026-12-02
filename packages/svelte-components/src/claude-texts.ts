// The words of the Claude card and its key field (ClaudeCard, ClaudeKeyField), in English and French (the app picks
// the language).
import type { ClaudeKeyStatus } from '@agoldenhub/page';

const ENGLISH = {
	heading: 'Claude',
	intro:
		'To use Claude here, paste an API key from your own Claude Console account (console.anthropic.com). It stays on this device and is only sent to Anthropic; each answer costs a few cents on your account.',
	placeholder: 'Claude API key (sk-ant-…)',
	/** the field's placeholder when the host keeps a key the page never sees */
	placeholderSealed: 'A key is saved (hidden): paste another to replace it',
	/** the line under the field, for each ClaudeKey status ('error' shows the host's own reason) */
	status: {
		saved: 'Key saved.',
		sealed: 'Key saved, encrypted by this computer.',
		removed: 'Key removed.',
		saving: 'Saving…',
		removing: 'Removing…',
		saveFailed: "The key couldn't be saved.",
		'': ''
	} satisfies Record<Exclude<ClaudeKeyStatus, 'error'>, string>
};

const FRENCH: typeof ENGLISH = {
	heading: 'Claude',
	intro:
		"Pour utiliser Claude ici, collez une clé d'API de votre propre compte Claude Console (console.anthropic.com). Elle reste sur cet appareil et n'est envoyée qu'à Anthropic ; chaque réponse coûte quelques centimes sur votre compte.",
	placeholder: "Clé d'API Claude (sk-ant-…)",
	placeholderSealed: 'Une clé est enregistrée (masquée) : collez-en une autre pour la remplacer',
	status: {
		saved: 'Clé enregistrée.',
		sealed: 'Clé enregistrée, chiffrée par cet ordinateur.',
		removed: 'Clé retirée.',
		saving: 'Enregistrement…',
		removing: 'Retrait…',
		saveFailed: "La clé n'a pas pu être enregistrée.",
		'': ''
	}
};

export type ClaudeTexts = typeof ENGLISH;

export const claudeTexts = (french: boolean): ClaudeTexts => (french ? FRENCH : ENGLISH);
