// The numbers a search runs on. Data only: the released app's values. How far it looks per depth: options/data.ts.

/** pictures and pages fetched at the same time */
export const WORKERS = 7;
/** addresses remembered per search (more are dropped) */
export const SEEN_MAX = 6000;
/** pages remembered per search */
export const PAGES_SEEN_MAX = 3000;
/** pictures taken off the queue beyond the depth's limit (some are skipped once the limit is reached) */
export const QUEUE_SLACK = 40;
/** pictures this sure are checked even past the depth's limit */
export const MUST_CHECK = 15;

/** Queue priorities (higher first). */
export const PRI = {
	/** the bigger versions of the link the user gave, and that link */
	link: 20,
	/** an address an engine listed, as it is */
	listed: 5,
	/** the first bigger version guessed for it (the next ones one less each) */
	upgrade: 8,
	/** a "page" that turned out to be a picture */
	pageWasPicture: 6,
	/** an address that says it is big… */
	bigBonus: 1,
	/** …or small */
	smallPenalty: 3,
	/** a picture named on a page: its score times this, at most `pageMax`… */
	pageScale: 0.6,
	pageMax: 7,
	/** …plus this for a bigger version guessed for it, less `pageStep` for each next one */
	pageUpgrade: 1,
	pageStep: 0.2
} as const;
/** addresses that say they are the big one, or a small one */
export const BIG_ADDRESS = /orig|full|large|max|raw|4k/i;
export const SMALL_ADDRESS = /thumb|small|preview|[^a-z]\d{2,3}x\d{2,3}[^0-9]/i;

/** fetching a found copy */
export const COPY_GRAB = { max: 45e6 } as const;
/** fetching a page: its first 3 MB are enough */
export const PAGE_GRAB = {
	max: 3e6,
	cut: true,
	accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
	timeout: 15000
} as const;
/** an answer of these types is not a picture */
export const NOT_PICTURE_TYPE = /html|json|text\//;

/** copies narrower or lower than this are ignored */
export const MIN_COPY_PX = 64;
/** without "Show smaller copies too": copies under this share of the input's pixels are left out… */
export const SMALLER_SHARE = 0.9;
/** …unless cropped matches are on and the copy is this much wider or taller */
export const LOOSE_GROW = 1.05;

/** progress bar: never full before the end, never empty once started (%) */
export const PROGRESS_MAX = 97;
export const PROGRESS_MIN = 4;
/** an engine's error is cut to this many letters */
export const NOTE_MAX = 60;

/** toasts (ms) */
export const NO_ENGINES_MS = 7000;
export const NEEDS_APP_MS = 6000;
