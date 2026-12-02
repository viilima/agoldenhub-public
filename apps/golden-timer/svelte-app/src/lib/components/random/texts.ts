import { isFrench } from '#lib/texts.js';

const time = (at: number): string =>
	new Date(at).toLocaleTimeString(isFrench ? 'fr' : [], { hour: 'numeric', minute: '2-digit' });

/** the words of the random timer */
export const texts = isFrench
	? {
			heading: 'Minuteur aléatoire',
			title: 'Minuteur aléatoire',
			shortest: 'Le plus court',
			longest: 'Le plus long',
			shortestMinutes: 'Minutes, au plus court',
			shortestSeconds: 'Secondes, au plus court',
			longestMinutes: 'Minutes, au plus long',
			longestSeconds: 'Secondes, au plus long',
			minutesUnit: 'm',
			secondsUnit: 's',
			quickRanges: 'Plages rapides',
			quick: ['5–20 s', '30 s–3 min', '1–10 min', '10–30 min'],
			secret: '??:??',
			blank: '--:--',
			start: 'Démarrer',
			pause: 'Pause',
			resume: 'Reprendre',
			dismiss: 'Arrêter',
			stop: 'Stop',
			idle: (from: string, to: string): string => `Sonnera quelque part entre ${from} et ${to}.`,
			lit: (at: number | null): string =>
				at === null
					? 'Mèche allumée. Ça sonnera quand ça sonnera.'
					: `Mèche allumée. Fin vers ${time(at)}.`,
			resumed: (at: number | null): string =>
				at === null ? 'Reprise.' : `Reprise. Fin vers ${time(at)}.`,
			still: (at: number | null): string =>
				at === null ? 'Toujours en cours.' : `Toujours en cours. Fin vers ${time(at)}.`,
			added: (at: number | null): string =>
				at === null ? 'Une minute de plus.' : `Une minute de plus. Fin vers ${time(at)}.`,
			paused: 'En pause.',
			time: (length: string): string => `Terminé ! Celui-ci a duré ${length}.`
		}
	: {
			heading: 'Random timer',
			title: 'Random timer',
			shortest: 'Shortest',
			longest: 'Longest',
			shortestMinutes: 'Shortest minutes',
			shortestSeconds: 'Shortest seconds',
			longestMinutes: 'Longest minutes',
			longestSeconds: 'Longest seconds',
			minutesUnit: 'm',
			secondsUnit: 's',
			quickRanges: 'Quick ranges',
			quick: ['5–20 s', '30 s–3 min', '1–10 min', '10–30 min'],
			secret: '??:??',
			blank: '--:--',
			start: 'Start',
			pause: 'Pause',
			resume: 'Resume',
			dismiss: 'Dismiss',
			stop: 'Stop',
			idle: (from: string, to: string): string =>
				`Will go off somewhere between ${from} and ${to}.`,
			lit: (at: number | null): string =>
				at === null
					? "Fuse lit. It'll go off when it goes off."
					: `Fuse lit. Est. done ${time(at)}.`,
			resumed: (at: number | null): string =>
				at === null ? 'Resumed.' : `Resumed. Est. done ${time(at)}.`,
			still: (at: number | null): string =>
				at === null ? 'Still running.' : `Still running. Est. done ${time(at)}.`,
			added: (at: number | null): string =>
				at === null ? 'Added a minute.' : `Added a minute. Est. done ${time(at)}.`,
			paused: 'Paused.',
			time: (length: string): string => `Time! That one was ${length}.`
		};
