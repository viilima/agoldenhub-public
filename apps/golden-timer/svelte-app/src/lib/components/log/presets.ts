// The timer log's fixed values: the choices of its filters and charts, how much it shows, its timings and the CSV
// export's columns.

export type LogView = 'log' | 'archive';
export const LOG_VIEWS = ['log', 'archive'] as const satisfies readonly LogView[];

/** the status filter: '' is any; 'running' is running or paused */
export type StatusFilter = '' | 'completed' | 'cancelled' | 'missed' | 'running';
export const STATUS_FILTERS = [
	'',
	'completed',
	'cancelled',
	'missed',
	'running'
] as const satisfies readonly StatusFilter[];

/** the pie chart's period: today, this week (from Monday), every entry */
export type PieRange = 'day' | 'week' | 'life';
export const PIE_RANGES = ['day', 'week', 'life'] as const satisfies readonly PieRange[];

/** the bar chart's period, in days (saved as text, as the earlier app did) */
export type HistRange = '7' | '30';
export const HIST_RANGES = ['7', '30'] as const satisfies readonly HistRange[];

/** entries shown at first, and added by each "Show more" */
export const PAGE_SIZE = 50;

/** a note is saved this long after the last key press (ms), and "Saved" shows this long */
export const NOTE_SAVE_MS = 400;
export const SAVED_SHOWN_MS = 1500;
/** a two-tap button waits this long for its second tap (ms) */
export const CONFIRM_MS = 3000;
/** how often finished entries are checked for the archive, and the hint's "in …" brought up to date (ms) */
export const ARCHIVE_CHECK_MS = 60_000;

export const NOTE_MAX = 2000;
export const CATEGORY_NAME_MAX = 30;
export const DAY_NAME_MAX = 40;

/** Custom and Random timer can't be deleted */
export const FIXED_CATEGORIES: readonly string[] = ['custom', 'random'];
/** picking this category keeps the entry's name; any other names the entry after it */
export const CUSTOM_CATEGORY = 'custom';

/**
 * The bar chart's drawing: its width (SVG units, stretched to the card's width), its height (px), its room for the
 * top gridline's label and for the day labels (px).
 */
export const HIST_WIDTH = 600;
export const HIST_HEIGHT = 170;
export const HIST_TOP = 16;
export const HIST_BOTTOM = 20;
/** the gap between bars, as a share of a bar's room */
export const HIST_GAP = 0.18;
/** with 30 days, every this many days gets a label (and the last) */
export const HIST_LABEL_EVERY = 5;

/**
 * The CSV export, as the earlier app wrote it: these columns, and the status in these words in every language, so
 * that a sheet built on it keeps working.
 */
export const CSV_COLUMNS = [
	'name',
	'category',
	'source',
	'status',
	'set_seconds',
	'ran_seconds',
	'started',
	'ended',
	'notes',
	'archived'
] as const;
export const CSV_STATUS = {
	running: 'Running',
	paused: 'Paused',
	completed: 'Finished',
	cancelled: 'Cancelled',
	missed: 'Missed'
} as const;
export const CSV_YES = 'yes';
export const CSV_NO = 'no';
