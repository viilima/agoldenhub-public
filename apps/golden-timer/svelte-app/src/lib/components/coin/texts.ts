// The words of the coin and dice panel and of the history panel, English and French.
import { isFrench } from '#lib/texts.js';
import type { AgoWords } from './model.js';
import type { Side } from './saved.js';

interface Words {
	coinTitle: string;
	diceTitle: string;
	flipOrRoll: string;
	coinOrDice: string;
	coin: string;
	die: (sides: number) => string;
	flipCoin: string;
	rollDie: string;
	tapToFlip: string;
	tapToRoll: string;
	headsFace: string;
	tailsFace: string;
	side: Record<Side, string>;
	yourCall: string;
	yourNumber: string;
	off: string;
	flip: string;
	roll: (sides: number) => string;
	bestOf: string;
	resetStats: string;
	/** the result line */
	flipping: string;
	score: (h: number, t: number) => string;
	wins: (side: Side, won: number, lost: number) => string;
	rolled: (n: number) => string;
	cleared: string;
	/** the hint under the call, before a result */
	pickSide: string;
	sideStarts: (side: Side) => string;
	sideAutoOff: (side: Side) => string;
	pickNumber: (sides: number) => string;
	numberStarts: (sides: number, pick: number) => string;
	numberGoes: (sides: number, pick: number) => string;
	/** the hint after a result */
	wonStarted: string;
	wonReady: string;
	wonBusy: string;
	missSide: (result: string) => string;
	missNumber: (n: number, pick: number) => string;
	/** stats */
	heads: string;
	tails: string;
	streak: string;
	streakValue: (count: number, side: Side) => string;
	rolls: string;
	hits: (count: number, pick: number) => string;
	average: string;
	none: string;
	/** the flip sound */
	sound: string;
	soundDefault: string;
	soundCustom: string;
	chooseSound: string;
	useDefault: string;
	soundTooBig: string;
	soundNotSaved: string;
	/** the history panel */
	historyTitle: string;
	historyEmpty: string;
	timerStarted: string;
	rolledOn: (sides: number, n: number) => string;
	ago: AgoWords;
	/** the clock's language: undefined is the system's */
	locale: string | undefined;
}

const EN: Words = {
	coinTitle: 'Coin flip',
	diceTitle: 'Dice roll',
	flipOrRoll: 'Flip or roll',
	coinOrDice: 'Coin or dice',
	coin: 'Coin',
	die: (sides) => `d${sides}`,
	flipCoin: 'Flip the coin',
	rollDie: 'Roll the die',
	tapToFlip: 'Tap to flip',
	tapToRoll: 'Tap to roll',
	headsFace: 'HEADS',
	tailsFace: 'TAILS',
	side: { H: 'Heads', T: 'Tails' },
	yourCall: 'Your call',
	yourNumber: 'Your number',
	off: 'Off',
	flip: 'Flip',
	roll: (sides) => `Roll d${sides}`,
	bestOf: 'Best of 3',
	resetStats: 'Reset stats',
	flipping: '…',
	score: (h, t) => `Heads ${h} – ${t} Tails`,
	wins: (side, won, lost) => `${side === 'H' ? 'Heads' : 'Tails'} wins ${won}–${lost}`,
	rolled: (n) => `Rolled ${n}`,
	cleared: 'Stats cleared',
	pickSide: 'Pick heads or tails to make a call.',
	sideStarts: (side) => `Timer starts if it lands on ${side === 'H' ? 'heads' : 'tails'}.`,
	sideAutoOff: (side) =>
		`Auto-start is off. Landing on ${side === 'H' ? 'heads' : 'tails'} won't start the timer.`,
	pickNumber: (sides) =>
		`Pick a number from 1 to ${sides}. If the die lands on it, you go to the timer.`,
	numberStarts: (sides, pick) => `Timer starts if the d${sides} lands on ${pick}.`,
	numberGoes: (sides, pick) => `If the d${sides} lands on ${pick}, you're taken to the timer.`,
	wonStarted: 'You called it! Random timer started.',
	wonReady: 'You called it! The timer is ready below. Press Start when you are.',
	wonBusy: 'You called it, but a timer is already running.',
	missSide: (result) => `${result}. Not your call, so no timer.`,
	missNumber: (n, pick) => `Rolled ${n}. Not your number (${pick}), so no timer.`,
	heads: 'Heads',
	tails: 'Tails',
	streak: 'Streak',
	streakValue: (count, side) => `${count}× ${side}`,
	rolls: 'Rolls',
	hits: (count, pick) => `${count}× ${pick}`,
	average: 'Average',
	none: '–',
	sound: 'Flip sound',
	soundDefault: 'Coin flip',
	soundCustom: 'Custom sound',
	chooseSound: 'Choose sound',
	useDefault: 'Use default',
	soundTooBig: 'That file is over 3 MB. Pick a shorter clip.',
	soundNotSaved: "Couldn't save that sound. Try a smaller file.",
	historyTitle: 'Last 10 flips & rolls',
	historyEmpty: 'No flips or rolls yet. Each one shows up here with the time you made it.',
	timerStarted: 'Timer started',
	rolledOn: (sides, n) => `d${sides}: rolled ${n}`,
	ago: {
		now: 'just now',
		seconds: (s) => `${s} s ago`,
		minutes: (m) => `${m} min ago`,
		hours: (h, m) => `${h} h ${m} min ago`,
		days: (d) => (d === 1 ? '1 day ago' : `${d} days ago`)
	},
	locale: undefined
};

const FR: Words = {
	coinTitle: 'Pile ou face',
	diceTitle: 'Lancer de dé',
	flipOrRoll: 'Pièce ou dé',
	coinOrDice: 'Pièce ou dés',
	coin: 'Pièce',
	die: (sides) => `d${sides}`,
	flipCoin: 'Lancer la pièce',
	rollDie: 'Lancer le dé',
	tapToFlip: 'Touchez pour lancer',
	tapToRoll: 'Touchez pour lancer',
	headsFace: 'FACE',
	tailsFace: 'PILE',
	side: { H: 'Face', T: 'Pile' },
	yourCall: 'Votre choix',
	yourNumber: 'Votre nombre',
	off: 'Aucun',
	flip: 'Lancer',
	roll: (sides) => `Lancer le d${sides}`,
	bestOf: 'Au meilleur des 3',
	resetStats: 'Remettre à zéro',
	flipping: '…',
	score: (h, t) => `Face ${h} – ${t} Pile`,
	wins: (side, won, lost) => `${side === 'H' ? 'Face' : 'Pile'} gagne ${won}–${lost}`,
	rolled: (n) => `Résultat : ${n}`,
	cleared: 'Statistiques effacées',
	pickSide: 'Choisissez face ou pile pour faire un pari.',
	sideStarts: (side) =>
		`Le minuteur démarre si la pièce tombe sur ${side === 'H' ? 'face' : 'pile'}.`,
	sideAutoOff: (side) =>
		`Le démarrage automatique est désactivé. Tomber sur ${side === 'H' ? 'face' : 'pile'} ne démarre pas le minuteur.`,
	pickNumber: (sides) =>
		`Choisissez un nombre de 1 à ${sides}. Si le dé tombe dessus, vous passez au minuteur.`,
	numberStarts: (sides, pick) => `Le minuteur démarre si le d${sides} tombe sur ${pick}.`,
	numberGoes: (sides, pick) => `Si le d${sides} tombe sur ${pick}, vous passez au minuteur.`,
	wonStarted: 'Bien vu ! Le minuteur aléatoire a démarré.',
	wonReady: 'Bien vu ! Le minuteur est prêt plus bas. Appuyez sur Démarrer quand vous voulez.',
	wonBusy: 'Bien vu, mais un minuteur tourne déjà.',
	missSide: (result) => `${result}. Ce n'est pas votre choix, donc pas de minuteur.`,
	missNumber: (n, pick) =>
		`Résultat : ${n}. Ce n'est pas votre nombre (${pick}), donc pas de minuteur.`,
	heads: 'Face',
	tails: 'Pile',
	streak: 'Série',
	streakValue: (count, side) => `${count}× ${side === 'H' ? 'F' : 'P'}`,
	rolls: 'Lancers',
	hits: (count, pick) => `${count}× ${pick}`,
	average: 'Moyenne',
	none: '–',
	sound: 'Son du lancer',
	soundDefault: 'Pièce',
	soundCustom: 'Son personnalisé',
	chooseSound: 'Choisir un son',
	useDefault: 'Son par défaut',
	soundTooBig: 'Ce fichier dépasse 3 Mo. Choisissez un extrait plus court.',
	soundNotSaved: "Impossible d'enregistrer ce son. Essayez un fichier plus petit.",
	historyTitle: '10 derniers lancers',
	historyEmpty: "Aucun lancer pour l'instant. Chacun s'affichera ici avec son heure.",
	timerStarted: 'Minuteur démarré',
	rolledOn: (sides, n) => `d${sides} : ${n}`,
	ago: {
		now: "à l'instant",
		seconds: (s) => `il y a ${s} s`,
		minutes: (m) => `il y a ${m} min`,
		hours: (h, m) => `il y a ${h} h ${m} min`,
		days: (d) => (d === 1 ? 'il y a 1 jour' : `il y a ${d} jours`)
	},
	locale: 'fr'
};

export const texts: Words = isFrench ? FR : EN;

/** the letter on a history chip */
export const chipLetter = (side: Side): string => (isFrench ? (side === 'H' ? 'F' : 'P') : side);
