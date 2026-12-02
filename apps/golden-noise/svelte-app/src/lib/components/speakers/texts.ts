// The words of My speakers and Settings → Speakers, English and French. Data only.
import type { ClaudeErrorCode } from '@agoldenhub/page';
import { isFrench } from '#lib/state/language.js';
import type { LimitedKey } from './presets.js';
import type { Speaker } from './saved.js';

type Confidence = NonNullable<Speaker['confidence']>;
/** why Claude gave no answer, other than an HTTP status (claudeFailed / claudeReason) */
type ClaudeWordedCode = Exclude<ClaudeErrorCode, `http:${number}`>;

const en = {
	heading: 'My speakers',
	intro:
		"Add the speakers the file will play on. Their specs are looked up on the web by Claude, and the app works out what the settings should stay within so hours of noise don't wear them out.",
	namePlaceholder: 'Brand and model, e.g. MEVOSTO DS19',
	lookUp: 'Look up specs',
	byHand: 'Add by hand',
	byHandWhy: 'Add them and type the specs yourself',
	typeFirst: 'Type the brand and model first.',
	added: 'Added. Type what you know from the box or manual; the advice updates as you go.',
	needKey: 'Add your Claude API key in the Settings tab first (or use Add by hand).',
	looking: (name: string) => `Looking up ${name} on the web… this takes up to a minute.`,
	found: (name: string) =>
		`Found ${name}. Check the numbers against the box or manual: shops don't always list them right. Edit specs fixes any of them.`,
	unreadable: "Claude's answer couldn't be read. Try again, or add them by hand.",
	claudeErrors: {
		'no-key': 'Add your Claude API key in the Settings tab first (or use Add by hand).',
		offline: "Couldn't reach Claude. Check the internet connection.",
		'bad-key': "That Claude API key isn't accepted. Check it in Settings → Claude.",
		busy: 'Claude is busy right now. Try again in a minute.',
		unreadable: "Claude's answer couldn't be read. Try again, or add them by hand."
	} satisfies Record<ClaudeWordedCode, string>,
	/** another HTTP status, with no reason given */
	claudeFailed: (status: string) => `Claude couldn't answer (${status}).`,
	/** the API's own reason (in English) */
	claudeReason: (reason: string) => `${reason}`,
	notFound: (name: string) =>
		`No specs were found for “${name}”. Check the brand and model, or add them by hand.`,
	inUse: ' · in use',
	use: 'Use these',
	edit: 'Edit specs',
	again: 'Look up again',
	remove: 'Remove',
	noSpecs: 'No specs yet: type them with Edit specs.',
	confidence: (c: Confidence) => `${c} confidence`,
	confidenceWhy: 'How sure the lookup was',
	powered: 'Powered (amplifier built in)',
	passive: 'Passive (needs an amplifier)',
	from: 'From: ',
	rms: (watts: number, each: number | null) => `${watts} W RMS${each ? ` (${each} W each)` : ''}`,
	woofer: (inches: number) => `${inches}" woofer`,
	tweeter: (inches: number) => `${inches}" tweeter`,
	fields: {
		low_hz: 'Lowest note (Hz)',
		high_hz: 'Highest note (Hz)',
		rms_w: 'Power, RMS, both together (W)',
		woofer_in: 'Woofer size (inches)'
	},
	recLow: (low: number) => `Low cut: ${low} Hz or higher`,
	recLowSteep: ', filter Steep or Very steep',
	recLowWhy: '. Below that the noise makes no sound, it only shakes the woofer.',
	lowFromSpec: (low: number) => `its lowest note is ${low} Hz`,
	lowFromWoofer: (inches: number, low: number) =>
		`a ${inches}" woofer plays down to about ${low} Hz`,
	lowTypical: 'typical for small speakers',
	recColor: 'Colour: Pink or darker',
	recColorWhich: ' (Deep, Brown, Pink)',
	recColorWhy:
		'White, Blue and Violet put most of the power in the tweeter, the first part to burn out under hours of steady noise. Fine for a short listen at low volume.',
	recMax: (bass: number, treble: number, warmth: number) =>
		`Bass: +${bass} dB at most · Treble: +${treble} dB at most · Warmth: ${warmth}% at most`,
	recLevel: (level: number) => `Loudness in file: ${level}% at most`,
	recLevelWhy: 'Leaves room so the MP3 never clips; clipping is harsh on tweeters.',
	recHigh: (high: string) =>
		`High cut: anything above ${high} is beyond what they play (harmless, just unused).`,
	recVolume: 'Volume on the speakers: about half or less for all-night play',
	recVolumeWatts: (w: number) =>
		`Steady noise is far harder on a speaker than music at the same volume: for hours on end keep it around ${w} W per speaker, a quarter of its rating. `,
	recVolumeNoWatts: 'Steady noise is far harder on a speaker than music at the same volume. ',
	recVolumeEnd: 'If it sounds harsh or the cabinet gets warm, turn it down.',
	outside: (name: string, list: string) =>
		`⚠ Outside what's safe for ${name} over many hours: ${list}.`,
	makeSafe: 'Make it safe',
	// Settings → Speakers
	settingsHeading: 'Speakers',
	safeBass: 'Keep the bass safe when no speakers are added (cuts below 40 Hz)',
	safeBassWhy:
		'Without speakers added, nothing else limits the deepest bass: below what speakers can play it makes no sound, only moves and heats the woofer. Adding your speakers gives limits made for them.',
	keepSafe: "Keep Randomize and Nudge inside what's safe for the speakers in use",
	holdsWhy:
		"While speakers are in use, these can't be moved past the safe line (unsafe buttons are greyed out). Untick one to move it freely; the line stays as a guide.",
	lockAll: 'Lock all',
	unlockAll: 'Unlock all',
	allHeld: 'All locked to the safe range',
	noneHeld: 'All unlocked',
	held: ' locked to the safe range',
	freed: ' unlocked',
	safeFor: (name: string, value: string, min: boolean, held: boolean) =>
		`Safe for ${name}: ${value}${min ? ' or higher' : ' at most'}${held ? ' (locked there)' : ' (not locked)'}.`,
	colorHeld: (name: string) =>
		`Locked: outside what's safe for ${name} (Settings > My speakers to unlock)`,
	steepHeld: (name: string) => `Locked: a low cut this gentle lets the rumble through to ${name}`,
	// Settings → Claude
	model: 'Model',
	keyWhy:
		'The key is one from your own Claude Console account (console.anthropic.com). It stays on this device and is only sent to Anthropic. A lookup costs a few cents.',
	limitNames: {
		low: 'Low cut',
		steep: 'Filter steepness',
		tilt: 'Colour',
		bass: 'Bass',
		treble: 'Treble',
		warmth: 'Warmth',
		level: 'Loudness in file'
	} satisfies Record<LimitedKey, string>
};

const fr: typeof en = {
	heading: 'Mes enceintes',
	intro:
		"Ajoutez les enceintes qui joueront le fichier. Claude cherche leurs caractéristiques sur le web, et l'app calcule les limites à respecter pour que des heures de bruit ne les usent pas.",
	namePlaceholder: 'Marque et modèle, p. ex. MEVOSTO DS19',
	lookUp: 'Chercher les caractéristiques',
	byHand: 'Ajouter à la main',
	byHandWhy: 'Les ajouter et taper vous-même les caractéristiques',
	typeFirst: "Tapez d'abord la marque et le modèle.",
	added: 'Ajoutées. Tapez ce que vous savez de la boîte ou du manuel ; les conseils suivent.',
	needKey:
		"Ajoutez d'abord votre clé d'API Claude dans l'onglet Réglages (ou utilisez Ajouter à la main).",
	looking: (name: string) => `Recherche de ${name} sur le web… jusqu'à une minute.`,
	found: (name: string) =>
		`${name} trouvées. Vérifiez les chiffres sur la boîte ou le manuel : les boutiques se trompent parfois. Modifier corrige n'importe lequel.`,
	unreadable: "La réponse de Claude n'a pas pu être lue. Réessayez, ou ajoutez-les à la main.",
	claudeErrors: {
		'no-key':
			"Ajoutez d'abord votre clé d'API Claude dans l'onglet Réglages (ou utilisez Ajouter à la main).",
		offline: 'Impossible de joindre Claude. Vérifiez la connexion internet.',
		'bad-key': "Cette clé d'API Claude n'est pas acceptée. Vérifiez-la dans Réglages → Claude.",
		busy: 'Claude est occupé en ce moment. Réessayez dans une minute.',
		unreadable: "La réponse de Claude n'a pas pu être lue. Réessayez, ou ajoutez-les à la main."
	},
	claudeFailed: (status: string) => `Claude n'a pas pu répondre (${status}).`,
	claudeReason: (reason: string) => `Claude n'a pas pu répondre : ${reason}`,
	notFound: (name: string) =>
		`Aucune caractéristique trouvée pour « ${name} ». Vérifiez la marque et le modèle, ou ajoutez-les à la main.`,
	inUse: ' · utilisées',
	use: 'Utiliser',
	edit: 'Modifier',
	again: 'Chercher à nouveau',
	remove: 'Retirer',
	noSpecs: 'Pas encore de caractéristiques : tapez-les avec Modifier.',
	confidence: (c: Confidence) =>
		`confiance ${({ high: 'haute', medium: 'moyenne', low: 'faible' } satisfies Record<Confidence, string>)[c]}`,
	confidenceWhy: 'À quel point la recherche était sûre',
	powered: 'Actives (ampli intégré)',
	passive: 'Passives (demandent un ampli)',
	from: 'Sources : ',
	rms: (watts: number, each: number | null) =>
		`${watts} W RMS${each ? ` (${each} W chacune)` : ''}`,
	woofer: (inches: number) => `woofer de ${inches}"`,
	tweeter: (inches: number) => `tweeter de ${inches}"`,
	fields: {
		low_hz: 'Note la plus basse (Hz)',
		high_hz: 'Note la plus haute (Hz)',
		rms_w: 'Puissance RMS, les deux ensemble (W)',
		woofer_in: 'Taille du woofer (pouces)'
	},
	recLow: (low: number) => `Coupe-bas : ${low} Hz ou plus`,
	recLowSteep: ', filtre Raide ou Très raide',
	recLowWhy: ". En dessous, le bruit ne s'entend pas, il ne fait que secouer le woofer.",
	lowFromSpec: (low: number) => `sa note la plus basse est ${low} Hz`,
	lowFromWoofer: (inches: number, low: number) =>
		`un woofer de ${inches}" descend jusqu'à environ ${low} Hz`,
	lowTypical: 'habituel pour de petites enceintes',
	recColor: 'Couleur : Rose ou plus sombre',
	recColorWhich: ' (Profond, Brun, Rose)',
	recColorWhy:
		"Blanc, Bleu et Violet mettent l'essentiel de la puissance dans le tweeter, la première pièce à griller sous des heures de bruit continu. Sans souci pour une courte écoute à faible volume.",
	recMax: (bass: number, treble: number, warmth: number) =>
		`Graves : +${bass} dB au plus · Aigus : +${treble} dB au plus · Chaleur : ${warmth} % au plus`,
	recLevel: (level: number) => `Volume dans le fichier : ${level} % au plus`,
	recLevelWhy:
		'Laisse de la marge pour que le MP3 ne sature jamais ; la saturation est dure pour les tweeters.',
	recHigh: (high: string) =>
		`Coupe-haut : au-dessus de ${high}, elles ne jouent plus (sans danger, juste inutile).`,
	recVolume: 'Volume des enceintes : environ la moitié ou moins pour toute une nuit',
	recVolumeWatts: (w: number) =>
		`Un bruit continu est bien plus dur pour une enceinte que de la musique au même volume : pendant des heures, restez vers ${w} W par enceinte, un quart de sa puissance. `,
	recVolumeNoWatts:
		'Un bruit continu est bien plus dur pour une enceinte que de la musique au même volume. ',
	recVolumeEnd: 'Si le son devient dur ou que le caisson chauffe, baissez.',
	outside: (name: string, list: string) =>
		`⚠ Hors de la zone sûre pour ${name} sur de longues heures : ${list}.`,
	makeSafe: 'Rendre sûr',
	settingsHeading: 'Enceintes',
	safeBass: "Protéger les graves quand aucune enceinte n'est ajoutée (coupe sous 40 Hz)",
	safeBassWhy:
		"Sans enceintes ajoutées, rien d'autre ne limite les graves les plus profonds : sous ce que les enceintes peuvent jouer, ils ne s'entendent pas et ne font que bouger et chauffer le woofer. Ajouter vos enceintes donne des limites faites pour elles.",
	keepSafe: 'Garder Au hasard et Varier dans la zone sûre des enceintes utilisées',
	holdsWhy:
		'Quand des enceintes sont utilisées, ces réglages ne peuvent pas dépasser la ligne sûre (les boutons dangereux sont grisés). Décochez-en un pour le déplacer librement ; la ligne reste comme repère.',
	lockAll: 'Tout verrouiller',
	unlockAll: 'Tout déverrouiller',
	allHeld: 'Tout verrouillé dans la zone sûre',
	noneHeld: 'Tout déverrouillé',
	held: ' verrouillé dans la zone sûre',
	freed: ' déverrouillé',
	safeFor: (name: string, value: string, min: boolean, held: boolean) =>
		`Sûr pour ${name} : ${value}${min ? ' ou plus' : ' au plus'}${held ? ' (verrouillé là)' : ' (non verrouillé)'}.`,
	colorHeld: (name: string) =>
		`Verrouillé : hors de la zone sûre pour ${name} (Réglages > Mes enceintes pour déverrouiller)`,
	steepHeld: (name: string) =>
		`Verrouillé : un coupe-bas aussi doux laisse passer le grondement vers ${name}`,
	model: 'Modèle',
	keyWhy:
		"La clé vient de votre propre compte Claude Console (console.anthropic.com). Elle reste sur cet appareil et n'est envoyée qu'à Anthropic. Une recherche coûte quelques centimes.",
	limitNames: {
		low: 'Coupe-bas',
		steep: 'Pente des filtres',
		tilt: 'Couleur',
		bass: 'Graves',
		treble: 'Aigus',
		warmth: 'Chaleur',
		level: 'Volume dans le fichier'
	}
};

export const texts = isFrench ? fr : en;
