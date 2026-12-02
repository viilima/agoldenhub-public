// The words of the sound's settings, English and French. Data only.
import { isFrench } from '#lib/state/language.js';
import type { ColorId, Grain, NumberKey } from './presets.js';

/** a colour's tilt rounded to the nearest multiple of 3 dB/oct, which has a hint */
export type ColorHintKey = '-9' | '-6' | '-3' | '0' | '3' | '6';

interface SliderWords {
	readonly label: string;
	readonly hint: string;
}

const en = {
	sound: 'Sound',
	texture: 'Texture',
	shape: 'Shape',
	steepness: 'Filter steepness',
	character: 'Character',
	characterHint:
		'Everything here stays the same the whole way through: no rising, falling or wobbling.',
	custom: 'Custom',
	colors: {
		deep: 'Deep',
		brown: 'Brown',
		pink: 'Pink',
		grey: 'Grey',
		white: 'White',
		blue: 'Blue',
		violet: 'Violet'
	} satisfies Record<ColorId, string>,
	/** by the nearest multiple of 3 dB/oct */
	colorHints: {
		'-9': 'Very deep: a heavy, distant rumble.',
		'-6': 'Deep and rumbly, like a distant waterfall or strong wind. The classic for focus and sleep.',
		'-3': 'Balanced, like steady rain. Softer than white, brighter than brown.',
		'0': 'Bright hiss, like a fan or radio static. Best at covering voices.',
		'3': 'Thin and airy, most of it up high.',
		'6': 'Very bright, almost only the top end.'
	} satisfies Record<ColorHintKey, string>,
	greyHint: 'Pink, evened out the way ears hear it: no part sounds louder than another.',
	grains: {
		smooth: 'Smooth',
		flat: 'Flat',
		velvet: 'Velvet',
		crackle: 'Crackle'
	} satisfies Record<Grain, string>,
	grainHints: {
		smooth: 'The most natural hiss.',
		flat: 'Slightly harder and grittier.',
		velvet:
			'Made of tiny clicks: at low density it sounds like light rain on a window, at high density it blurs into smooth noise.',
		crackle: 'Uneven clicks, like a fire or an old record. Lower density, fewer crackles.'
	} satisfies Record<Grain, string>,
	steeps: ['Gentle', 'Steep', 'Very steep'],
	sliders: {
		tilt: {
			label: 'Colour',
			hint: 'Lower is deeper and darker, higher is brighter and hissier. Brown is −6, pink −3, white 0.'
		},
		density: { label: 'Density', hint: '' },
		low: { label: 'Low cut', hint: 'Removes the deepest rumble below this.' },
		high: { label: 'High cut', hint: 'Removes the hiss above this: lower is more muffled.' },
		bass: { label: 'Bass', hint: '' },
		mid: { label: 'Middle', hint: '' },
		midF: { label: 'Middle at', hint: '' },
		midQ: { label: 'Middle width', hint: '' },
		treble: { label: 'Treble', hint: '' },
		width: { label: 'Stereo width', hint: '' },
		space: { label: 'Space (room)', hint: '' },
		warmth: { label: 'Warmth', hint: '' },
		bits: { label: 'Lo-fi: detail', hint: '' },
		hold: { label: 'Lo-fi: rate', hint: '' },
		level: { label: 'Loudness in file', hint: '' }
	} satisfies Record<NumberKey, SliderWords>,
	/** slider value words */
	off: 'Off',
	mono: 'Mono',
	full: 'Full',
	wide: 'Wide',
	medium: 'Medium',
	narrow: 'Narrow',
	perOctave: ' dB/oct',
	perSecond: ' /s',
	bit: ' bit',
	randomize: '🎲 Randomize',
	randomizeWhy: 'A whole new sound (locked settings stay as they are)',
	nudge: '〰 Nudge',
	nudgeWhy: 'Small changes to the current sound (locked settings stay as they are)',
	reset: 'Reset',
	lockHint:
		'Right-click a setting (long-press on the phone) to lock it: it turns dark red and Randomize, Nudge and Reset leave it alone.',
	locked: ' locked',
	unlocked: ' unlocked',
	allLocked: 'Everything is locked.',
	madeSafe: 'Brought inside the safe range',
	listen: '▶ Listen',
	stop: '■ Stop',
	volume: 'Preview volume'
};

const fr: typeof en = {
	sound: 'Son',
	texture: 'Texture',
	shape: 'Forme',
	steepness: 'Pente des filtres',
	character: 'Caractère',
	characterHint:
		'Tout ici reste pareil du début à la fin : rien ne monte, ne descend ni ne vacille.',
	custom: 'Personnalisé',
	colors: {
		deep: 'Profond',
		brown: 'Brun',
		pink: 'Rose',
		grey: 'Gris',
		white: 'Blanc',
		blue: 'Bleu',
		violet: 'Violet'
	},
	colorHints: {
		'-9': 'Très profond : un grondement lourd et lointain.',
		'-6': "Profond et grondant, comme une chute d'eau au loin ou un vent fort. Le classique pour se concentrer et dormir.",
		'-3': 'Équilibré, comme une pluie régulière. Plus doux que le blanc, plus clair que le brun.',
		'0': 'Un souffle clair, comme un ventilateur ou une radio entre deux stations. Le meilleur pour couvrir les voix.',
		'3': 'Fin et aérien, surtout dans les aigus.',
		'6': 'Très clair, presque seulement le haut.'
	},
	greyHint:
		"Rose, égalisé comme l'oreille l'entend : aucune partie ne semble plus forte qu'une autre.",
	grains: { smooth: 'Doux', flat: 'Plat', velvet: 'Velours', crackle: 'Crépitant' },
	grainHints: {
		smooth: 'Le souffle le plus naturel.',
		flat: 'Un peu plus dur et granuleux.',
		velvet:
			'Fait de petits clics : à faible densité on dirait une pluie légère sur une vitre, à forte densité ça se fond en un souffle doux.',
		crackle:
			'Des clics irréguliers, comme un feu ou un vieux disque. Moins de densité, moins de crépitements.'
	},
	steeps: ['Douce', 'Raide', 'Très raide'],
	sliders: {
		tilt: {
			label: 'Couleur',
			hint: 'Plus bas, plus profond et sombre ; plus haut, plus clair et soufflant. Brun −6, rose −3, blanc 0.'
		},
		density: { label: 'Densité', hint: '' },
		low: { label: 'Coupe-bas', hint: 'Enlève le grondement le plus grave sous cette valeur.' },
		high: { label: 'Coupe-haut', hint: 'Enlève le souffle au-dessus : plus bas, plus étouffé.' },
		bass: { label: 'Graves', hint: '' },
		mid: { label: 'Médiums', hint: '' },
		midF: { label: 'Médiums à', hint: '' },
		midQ: { label: 'Largeur des médiums', hint: '' },
		treble: { label: 'Aigus', hint: '' },
		width: { label: 'Largeur stéréo', hint: '' },
		space: { label: 'Espace (pièce)', hint: '' },
		warmth: { label: 'Chaleur', hint: '' },
		bits: { label: 'Lo-fi : détail', hint: '' },
		hold: { label: 'Lo-fi : fréquence', hint: '' },
		level: { label: 'Volume dans le fichier', hint: '' }
	},
	off: 'Non',
	mono: 'Mono',
	full: 'Plein',
	wide: 'Large',
	medium: 'Moyen',
	narrow: 'Étroit',
	perOctave: ' dB/oct',
	perSecond: ' /s',
	bit: ' bit',
	randomize: '🎲 Au hasard',
	randomizeWhy: 'Un tout nouveau son (les réglages verrouillés restent tels quels)',
	nudge: '〰 Varier',
	nudgeWhy: 'De petits changements au son actuel (les réglages verrouillés restent tels quels)',
	reset: 'Réinitialiser',
	lockHint:
		"Clic droit sur un réglage (appui long sur le téléphone) pour le verrouiller : il devient rouge foncé et Au hasard, Varier et Réinitialiser n'y touchent pas.",
	locked: ' verrouillé',
	unlocked: ' déverrouillé',
	allLocked: 'Tout est verrouillé.',
	madeSafe: 'Ramené dans la zone sûre',
	listen: '▶ Écouter',
	stop: '■ Arrêter',
	volume: "Volume d'écoute"
};

export const texts = isFrench ? fr : en;
