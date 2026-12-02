// The numbers picture matching runs on. Data only: change a threshold here, never in the logic.

/** How a found copy relates to the picture being looked up. */
export type MatchKind = 'same' | 'mirror' | 'wider' | 'part' | 'edited';

/** Long side, in pixels, of the small grey copy every fingerprint is taken from. */
export const MINI_LONG_SIDE = 96;

/** Weights that turn red, green and blue into one grey value. */
export const LUMA = { r: 0.299, g: 0.587, b: 0.114 } as const;

/** The fingerprint grid: 16 rows of 16 "darker than the cell to its right" answers. */
export const HASH_COLS = 16;
export const HASH_ROWS = 16;
/** 256 bits kept in eight 32-bit words. */
export const HASH_WORDS = 8;

/** Differing bits (of 256) still counted as the same picture. Unrelated pictures land around 110 to 130. */
export const T_SAME = 30;
/** …as one picture being a cropped part of the other. */
export const T_CROP = 42;
/** …as an edited copy (recoloured, retouched, text added). */
export const T_EDIT = 62;

/** Shapes (width / height) closer than this share of each other count as the same shape. */
export const SAME_SHAPE = 0.045;
/** Shapes closer than this may still be an edited copy. */
export const EDIT_SHAPE = 0.13;
/** A crop window at least this share of the whole is the whole picture, not a part of it. */
export const WHOLE_WINDOW = 0.97;

/** Window sizes (share of the widest window of that shape) tried in the coarse crop search, largest first. */
export const WINDOW_SIZES = [1, 0.92, 0.84, 0.76, 0.68, 0.6, 0.52, 0.45, 0.38] as const;
/** Places tried along each side in the coarse search: 0/6 … 6/6 of the free room. */
export const WINDOW_STEPS = 6;
/** Windows narrower or lower than this many mini pixels are too small to fingerprint. */
export const MIN_WINDOW_PX = 14;
/** Finer passes around the best coarse window, each halving the steps. */
export const REFINE_PASSES = 2;
/** The first finer pass moves the window by this share of the free room… */
export const REFINE_PLACE_STEP = 1 / 12;
/** …and resizes it by this share. */
export const REFINE_SIZE_STEP = 0.04;
/** Only windows closer than this get the finer passes: anything farther is unrelated. */
export const REFINE_BELOW = 110;
/** The finer passes never shrink a window to this share or below. */
export const REFINE_MIN_SIZE = 0.3;
/** Distance reported when no window could be tried at all (more than the 256 bits a fingerprint has). */
export const NO_MATCH = 999;

/** Order of kinds when sorting by match; 0 means "the same picture". */
export const KIND_RANK = {
	same: 0,
	mirror: 0,
	wider: 1,
	edited: 2,
	part: 3
} as const satisfies Record<MatchKind, number>;

/** When the biggest copy looks enlarged, the biggest real one is the pick if at least this share of its width. */
export const SOFT_PICK_WIDTH = 0.6;

/** The blown-up check: the middle piece measured, and where "soft" starts. */
export const ENLARGED = {
	/** Side of the square piece taken from the middle of the picture. */
	piece: 512,
	/** Pictures whose short side is under this are not checked. */
	minPiece: 96,
	/** Smallest loss used when dividing, so a flat piece does not divide by zero. */
	floor: 0.01,
	/** A fall below this… */
	softFall: 0.42,
	/** …with a first-scale loss below this means the copy looks enlarged. */
	softE1: 0.75,
	/** Only copies this many times wider and taller than the input are checked. */
	checkRatio: 1.25
} as const;

/** Thumbnails: long side and JPEG quality. */
export const THUMB_LONG_SIDE = 420;
export const THUMB_QUALITY = 0.82;
/** A shrink below this share of the original halves the picture in steps first. */
export const HALVE_BELOW = 0.5;
/** Halving stops once one more halving would come within this share of the target size. */
export const HALVE_MARGIN = 1.2;
/** How long a fallback picture address stays alive after decoding (ms). */
export const OBJECT_URL_LIFE_MS = 30000;

/** Bytes in a kilobyte, megabyte, gigabyte. */
export const KB = 1024;
export const MB = 1048576;
export const GB = 1073741824;
/** Sizes from this many bytes up show megabytes with no decimals. */
export const MB_NO_DECIMALS = 104857600;
/** File names: longest extension and host kept. */
export const NAME_EXT_MAX = 5;
export const NAME_HOST_MAX = 40;
/** File name start and the extension used when the type is unknown. */
export const NAME_PREFIX = 'finder-';
export const DEFAULT_EXT = 'jpg';
