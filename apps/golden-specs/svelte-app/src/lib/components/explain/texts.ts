// ✨ Explain it's words, English and French. Data only.
import { type ClaudeErrorCode, isFrench } from '@agoldenhub/page';

/** why Claude gave no answer, other than an HTTP status (failedStatus / failed with the API's reason) */
type ClaudeWordedCode = Exclude<ClaudeErrorCode, `http:${number}`>;

const en = {
	button: '✨ Explain it',
	buttonTitle: 'Claude reads the report and explains this device in plain words',
	heading: "✨ Claude's take",
	reading: '✨ Claude is reading the report…',
	waitScan: 'Wait for the scan to finish.',
	needKey: 'Add your Claude API key first, under Settings → Claude.',
	/** Claude's error in words, put after "Claude couldn't explain it: " */
	failed: (why: string) => `Claude couldn't explain it: ${why}`,
	claudeErrors: {
		'no-key': 'Add your Claude API key first, under Settings → Claude.',
		offline: "Couldn't reach Claude. Check the internet connection.",
		'bad-key': "That Claude API key isn't accepted. Check it in Settings → Claude.",
		busy: 'Claude is busy right now. Try again in a minute.',
		unreadable: "Claude's answer couldn't be read. Try again."
	} satisfies Record<ClaudeWordedCode, string>,
	/** another HTTP status, with no reason given */
	failedStatus: (status: string) => `Claude couldn't answer (${status}).`,
	/** Settings → Claude: what the key is used for here */
	keyWhy:
		'✨ Explain it sends the report at the Detailed level to Claude with this key. Serial numbers and network addresses are never in it.'
};

const fr: typeof en = {
	button: '✨ Expliquer',
	buttonTitle: 'Claude lit le rapport et explique cet appareil en mots simples',
	heading: "✨ L'avis de Claude",
	reading: '✨ Claude lit le rapport…',
	waitScan: "Attendez la fin de l'analyse.",
	needKey: "Ajoutez d'abord votre clé d'API Claude, dans Réglages → Claude.",
	failed: (why: string) => `Claude n'a pas pu l'expliquer : ${why}`,
	claudeErrors: {
		'no-key': "Ajoutez d'abord votre clé d'API Claude, dans Réglages → Claude.",
		offline: 'Impossible de joindre Claude. Vérifiez la connexion internet.',
		'bad-key': "Cette clé d'API Claude n'est pas acceptée. Vérifiez-la dans Réglages → Claude.",
		busy: 'Claude est occupé en ce moment. Réessayez dans une minute.',
		unreadable: "La réponse de Claude n'a pas pu être lue. Réessayez."
	},
	failedStatus: (status: string) => `Claude n'a pas pu répondre (${status}).`,
	keyWhy:
		"✨ Expliquer envoie le rapport au niveau Détaillé à Claude avec cette clé. Les numéros de série et les adresses réseau n'y sont jamais."
};

export const texts = isFrench ? fr : en;
