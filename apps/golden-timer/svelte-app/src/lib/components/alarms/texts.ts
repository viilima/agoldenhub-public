// The words of the Alarms card, English and French. An alarm's countdown label (in the log too) is made here.
import { isFrench } from '#lib/texts.js';
import type { AddError, RepeatName } from './model.js';

interface Words {
	title: string;
	time: string;
	name: string;
	namePlaceholder: string;
	repeatOn: string;
	/** by `Date.getDay`: Sunday first */
	days: readonly string[];
	hint: string;
	add: string;
	errors: Record<AddError, string>;
	empty: string;
	/** an alarm with no name */
	unnamed: string;
	repeat: Record<RepeatName, string>;
	next: (at: number) => string;
	switchOn: (name: string, time: string) => string;
	remove: (name: string, time: string) => string;
	tapAgain: string;
	/** its countdown's name in the Running list and the log */
	label: (name: string, time: string) => string;
}

const when = (at: number, locale: string | undefined): string =>
	new Date(at).toLocaleString(locale ?? [], {
		weekday: 'short',
		hour: '2-digit',
		minute: '2-digit'
	});

const EN: Words = {
	title: 'Alarms',
	time: 'Alarm time',
	name: 'Alarm name',
	namePlaceholder: 'Name (optional)',
	repeatOn: 'Repeat on',
	days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
	hint: 'Pick days to repeat it every week; no days = rings once. It rings with your alarm sound (Settings).',
	add: 'Add alarm',
	errors: { noTime: 'Pick a time first.', tooMany: 'You can have up to 30 alarms.' },
	empty: 'No alarms yet.',
	unnamed: 'Alarm',
	repeat: { once: 'Once', daily: 'Every day', weekdays: 'Weekdays', weekends: 'Weekends' },
	next: (at) => `next ${when(at, undefined)}`,
	switchOn: (name, time) => `${name} ${time} on`,
	remove: (name, time) => `Delete alarm ${name} ${time}`,
	tapAgain: 'Tap again',
	label: (name, time) => `⏰ ${name} · ${time}`
};

const FR: Words = {
	title: 'Alarmes',
	time: "Heure de l'alarme",
	name: "Nom de l'alarme",
	namePlaceholder: 'Nom (facultatif)',
	repeatOn: 'Répéter le',
	days: ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'],
	hint: "Choisissez des jours pour la répéter chaque semaine ; aucun jour = elle sonne une fois. Elle sonne avec votre son d'alarme (Réglages).",
	add: 'Ajouter une alarme',
	errors: {
		noTime: "Choisissez d'abord une heure.",
		tooMany: "Vous pouvez avoir jusqu'à 30 alarmes."
	},
	empty: 'Aucune alarme pour le moment.',
	unnamed: 'Alarme',
	repeat: {
		once: 'Une fois',
		daily: 'Tous les jours',
		weekdays: 'En semaine',
		weekends: 'Le week-end'
	},
	next: (at) => `prochaine ${when(at, 'fr')}`,
	switchOn: (name, time) => `${name} ${time} activée`,
	remove: (name, time) => `Supprimer l'alarme ${name} ${time}`,
	tapAgain: 'Touchez encore',
	label: (name, time) => `⏰ ${name} · ${time}`
};

export const texts: Words = isFrench ? FR : EN;
