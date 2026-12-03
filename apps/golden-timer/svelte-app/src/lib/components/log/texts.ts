// The words of the timer log, its charts and the categories panel, English and French. Category names are saved data
// and show as they were saved.
import type { EntryStatus } from '#lib/state/index.js';
import { isFrench } from '#lib/texts.js';
import type { TimeWords } from './format.js';
import type { HistRange, LogView, PieRange, StatusFilter } from './presets.js';

interface Words {
	title: string;
	viewLabel: string;
	view: (view: LogView, count: number) => string;
	/** the four stats */
	today: string;
	thisWeek: string;
	timersThisWeek: string;
	topCategory: string;
	none: string;
	/** filters */
	search: string;
	searchLabel: string;
	catFilter: string;
	catMenu: string;
	allCategories: string;
	someCategories: (n: number) => string;
	showAll: string;
	done: string;
	statusFilter: string;
	statusOption: Record<StatusFilter, string>;
	/** the buttons over the list and what they answer */
	archiveAll: string;
	copyCsv: string;
	hideCsv: string;
	csvLabel: string;
	csvHint: string;
	deleteArchived: string;
	tapToDelete: string;
	archivedN: (n: number) => string;
	nothingToArchive: string;
	deletedArchivedN: (n: number) => string;
	midnightHint: (left: string) => string;
	/** the list */
	emptyLog: string;
	emptyArchive: string;
	noMatch: string;
	showMore: (left: number) => string;
	timersN: (n: number) => string;
	rename: string;
	renameDay: string;
	dayName: string;
	dayNamePlaceholder: string;
	/** one entry */
	status: Record<EntryStatus, string>;
	started: string;
	ended: Record<EntryStatus, string>;
	estDone: string;
	set: (length: string) => string;
	ran: (length: string) => string;
	total: (length: string) => string;
	categoryFor: (name: string) => string;
	notePlaceholder: string;
	noteFor: (name: string) => string;
	saved: string;
	runAgain: string;
	archive: string;
	restore: string;
	delete: string;
	tapAgain: string;
	startedAgain: (name: string) => string;
	archivedOne: string;
	restoredOne: string;
	deletedOne: string;
	/** charts */
	pieTitle: string;
	pieLabel: string;
	pieRange: Record<PieRange, string>;
	pieEmpty: Record<PieRange, string>;
	runsTitle: string;
	runs: (n: number) => string;
	histTitle: string;
	histLabel: string;
	histRange: Record<HistRange, string>;
	histEmpty: (days: number) => string;
	histFoot: (total: string, average: string) => string;
	histActive: (active: number, days: number) => string;
	/** the categories panel */
	categories: string;
	changeColor: (name: string) => string;
	categoryName: string;
	timersCount: (n: number) => string;
	newCategory: string;
	add: string;
	time: TimeWords;
	/** dates and numbers in this language: undefined is the system's */
	locale: string | undefined;
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

const EN: Words = {
	title: 'Timer log',
	viewLabel: 'Log or archive',
	view: (view, count) => `${view === 'log' ? 'Log' : 'Archive'} (${count})`,
	today: 'Today',
	thisWeek: 'This week',
	timersThisWeek: 'Timers this week',
	topCategory: 'Top category',
	none: '–',
	search: 'Search names and notes',
	searchLabel: 'Search the log',
	catFilter: 'Filter by category',
	catMenu: 'Categories to show',
	allCategories: 'All categories',
	someCategories: (n) => `${n} categories`,
	showAll: 'Show all',
	done: 'Done',
	statusFilter: 'Filter by status',
	statusOption: {
		'': 'Any status',
		completed: 'Finished',
		cancelled: 'Cancelled',
		missed: 'Missed alarms',
		running: 'Running or paused'
	},
	archiveAll: 'Archive all finished',
	copyCsv: 'Copy as CSV',
	hideCsv: 'Hide CSV',
	csvLabel: 'Log as CSV',
	csvHint: 'Select all and copy the text below.',
	deleteArchived: 'Delete all archived',
	tapToDelete: 'Tap again to delete',
	archivedN: (n) => `Archived ${plural(n, 'timer', 'timers')}.`,
	nothingToArchive: 'Nothing finished to archive.',
	deletedArchivedN: (n) => `Deleted ${n} archived ${n === 1 ? 'timer' : 'timers'}.`,
	midnightHint: (left) => `Finished timers move to the Archive at midnight (in ${left}).`,
	emptyLog: 'Nothing logged yet. Every timer you start, including random timers, shows up here.',
	emptyArchive: 'The archive is empty. Archive finished timers from the log to tidy it up.',
	noMatch: 'No timers match these filters.',
	showMore: (left) => `Show more (${left} left)`,
	timersN: (n) => plural(n, 'timer', 'timers'),
	rename: 'Rename',
	renameDay: 'Rename this day',
	dayName: 'Name for this day',
	dayNamePlaceholder: 'Name this day',
	status: {
		running: 'Running',
		paused: 'Paused',
		completed: 'Finished',
		cancelled: 'Cancelled',
		missed: 'Missed'
	},
	started: 'Started',
	ended: {
		running: 'Running',
		paused: 'Paused',
		completed: 'Completed',
		cancelled: 'Stopped',
		missed: 'Missed'
	},
	estDone: 'Est. done',
	set: (length) => `Set ${length}`,
	ran: (length) => `Ran ${length}`,
	total: (length) => `Total ${length}`,
	categoryFor: (name) => `Category for ${name}`,
	notePlaceholder: 'Add a note…',
	noteFor: (name) => `Note for ${name}`,
	saved: 'Saved',
	runAgain: 'Run again',
	archive: 'Archive',
	restore: 'Restore',
	delete: 'Delete',
	tapAgain: 'Tap again',
	startedAgain: (name) => `Started ${name} again.`,
	archivedOne: 'Archived.',
	restoredOne: 'Restored to the log until midnight.',
	deletedOne: 'Deleted.',
	pieTitle: 'Time by category',
	pieLabel: 'Pie chart period',
	pieRange: { day: 'Today', week: 'This week', life: 'Lifetime' },
	pieEmpty: {
		day: 'No timed minutes today.',
		week: 'No timed minutes this week.',
		life: 'No timed minutes yet.'
	},
	runsTitle: 'Timers run',
	runs: (n) => `${n}×`,
	histTitle: 'Time per day',
	histLabel: 'History period',
	histRange: { '7': '7 days', '30': '30 days' },
	histEmpty: (days) => `No timed minutes in the last ${days} days.`,
	histFoot: (total, average) => `Total ${total} · average ${average} a day`,
	histActive: (active, days) => ` · ${active} of ${days} days with timers`,
	categories: 'Categories',
	changeColor: (name) => `Change colour of ${name}`,
	categoryName: 'Category name',
	timersCount: (n) => plural(n, 'timer', 'timers'),
	newCategory: 'New category name',
	add: 'Add',
	time: { h: 'h', min: 'min', s: 's', today: 'Today', yesterday: 'Yesterday' },
	locale: undefined
};

const FR: Words = {
	title: 'Journal des minuteurs',
	viewLabel: 'Journal ou archive',
	view: (view, count) => `${view === 'log' ? 'Journal' : 'Archive'} (${count})`,
	today: "Aujourd'hui",
	thisWeek: 'Cette semaine',
	timersThisWeek: 'Minuteurs cette semaine',
	topCategory: 'Catégorie principale',
	none: '–',
	search: 'Chercher dans les noms et les notes',
	searchLabel: 'Chercher dans le journal',
	catFilter: 'Filtrer par catégorie',
	catMenu: 'Catégories à afficher',
	allCategories: 'Toutes les catégories',
	someCategories: (n) => `${n} catégories`,
	showAll: 'Tout afficher',
	done: 'OK',
	statusFilter: 'Filtrer par état',
	statusOption: {
		'': 'Tous les états',
		completed: 'Terminés',
		cancelled: 'Annulés',
		missed: 'Alarmes manquées',
		running: 'En cours ou en pause'
	},
	archiveAll: 'Archiver tous les terminés',
	copyCsv: 'Copier en CSV',
	hideCsv: 'Masquer le CSV',
	csvLabel: 'Journal en CSV',
	csvHint: 'Sélectionnez tout et copiez le texte ci-dessous.',
	deleteArchived: 'Supprimer toute l’archive',
	tapToDelete: 'Touchez encore pour supprimer',
	archivedN: (n) => `${plural(n, 'minuteur archivé', 'minuteurs archivés')}.`,
	nothingToArchive: 'Rien de terminé à archiver.',
	deletedArchivedN: (n) =>
		`${plural(n, 'minuteur archivé supprimé', 'minuteurs archivés supprimés')}.`,
	midnightHint: (left) => `Les minuteurs terminés passent dans l’archive à minuit (dans ${left}).`,
	emptyLog:
		'Rien dans le journal pour l’instant. Chaque minuteur lancé, y compris aléatoire, s’affiche ici.',
	emptyArchive:
		'L’archive est vide. Archivez les minuteurs terminés du journal pour y faire de la place.',
	noMatch: 'Aucun minuteur ne correspond à ces filtres.',
	showMore: (left) => `Afficher plus (encore ${left})`,
	timersN: (n) => plural(n, 'minuteur', 'minuteurs'),
	rename: 'Renommer',
	renameDay: 'Renommer ce jour',
	dayName: 'Nom de ce jour',
	dayNamePlaceholder: 'Nommer ce jour',
	status: {
		running: 'En cours',
		paused: 'En pause',
		completed: 'Terminé',
		cancelled: 'Annulé',
		missed: 'Manqué'
	},
	started: 'Début',
	ended: {
		running: 'En cours',
		paused: 'En pause',
		completed: 'Terminé',
		cancelled: 'Arrêté',
		missed: 'Manqué'
	},
	estDone: 'Fin prévue',
	set: (length) => `Durée ${length}`,
	ran: (length) => `Écoulé ${length}`,
	total: (length) => `Total ${length}`,
	categoryFor: (name) => `Catégorie de ${name}`,
	notePlaceholder: 'Ajouter une note…',
	noteFor: (name) => `Note de ${name}`,
	saved: 'Enregistré',
	runAgain: 'Relancer',
	archive: 'Archiver',
	restore: 'Restaurer',
	delete: 'Supprimer',
	tapAgain: 'Touchez encore',
	startedAgain: (name) => `${name} relancé.`,
	archivedOne: 'Archivé.',
	restoredOne: 'Remis dans le journal jusqu’à minuit.',
	deletedOne: 'Supprimé.',
	pieTitle: 'Temps par catégorie',
	pieLabel: 'Période du graphique',
	pieRange: { day: "Aujourd'hui", week: 'Cette semaine', life: 'Depuis le début' },
	pieEmpty: {
		day: "Aucune minute chronométrée aujourd'hui.",
		week: 'Aucune minute chronométrée cette semaine.',
		life: 'Aucune minute chronométrée pour l’instant.'
	},
	runsTitle: 'Minuteurs lancés',
	runs: (n) => `${n}×`,
	histTitle: 'Temps par jour',
	histLabel: 'Période de l’historique',
	histRange: { '7': '7 jours', '30': '30 jours' },
	histEmpty: (days) => `Aucune minute chronométrée ces ${days} derniers jours.`,
	histFoot: (total, average) => `Total ${total} · moyenne ${average} par jour`,
	histActive: (active, days) => ` · ${active} jours sur ${days} avec des minuteurs`,
	categories: 'Catégories',
	changeColor: (name) => `Changer la couleur de ${name}`,
	categoryName: 'Nom de la catégorie',
	timersCount: (n) => plural(n, 'minuteur', 'minuteurs'),
	newCategory: 'Nom de la nouvelle catégorie',
	add: 'Ajouter',
	time: { h: 'h', min: 'min', s: 's', today: "Aujourd'hui", yesterday: 'Hier' },
	locale: 'fr'
};

export const texts: Words = isFrench ? FR : EN;
