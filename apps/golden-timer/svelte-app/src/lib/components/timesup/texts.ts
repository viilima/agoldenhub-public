import { isFrench } from '#lib/texts.js';

/** the words of time's up and of its settings */
export const texts = isFrench
	? {
			big: '⏰ TERMINÉ !',
			label: 'Temps écoulé',
			dismiss: 'Arrêter',
			hint: 'ou appuyez sur Espace / Échap',
			pageTitle: '⏰ Terminé ! — aGoldenTimer',
			beeps: 'Bips (intégrés)',
			customSound: 'Son personnalisé',
			sounds: (count: number): string => `${count} sons`,
			done: (titles: readonly string[]): string =>
				titles.length > 2
					? `${titles.length} minuteurs sont terminés`
					: titles.join(' · ') + (titles.length > 1 ? ' sont terminés' : ' est terminé')
		}
	: {
			big: '⏰ TIME!',
			label: "Time's up",
			dismiss: 'Dismiss',
			hint: 'or press Space / Esc',
			pageTitle: '⏰ Time! — aGoldenTimer',
			beeps: 'Beeps (built in)',
			customSound: 'Custom sound',
			sounds: (count: number): string => `${count} sounds`,
			done: (titles: readonly string[]): string =>
				titles.length > 2
					? `${titles.length} timers are done`
					: titles.join(' · ') + (titles.length > 1 ? ' are done' : ' is done')
		};
