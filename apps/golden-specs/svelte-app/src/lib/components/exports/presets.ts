// The saved files' fixed values: the stored keys, the file types, the words inside the files (English, as released),
// and the sizes and colours of the two pictures (they are the files' look, not the page's, so they don't follow the
// theme). Data only.

/** "Save a report by itself when something changed" (`agoldenspecs:autoSave`, a JSON boolean, as released) */
export const AUTO_SAVE_KEY = 'autoSave';
/** the last saved report's fingerprint (`agoldenspecs:savedPrint`, a JSON string, as released) */
export const SAVED_PRINT_KEY = 'savedPrint';

export const JPEG_MIME = 'image/jpeg';
export const TEXT_MIME = 'text/plain';
/** the text file starts with a byte order mark, so Notepad and phones read it as UTF-8 */
export const BOM = '﻿';
/** the text file's line ends (Windows'), as released */
export const CRLF = '\r\n';
/** how wide the text report's rules are */
export const TEXT_WIDTH = 64;
/** a field's dots reach at least this far, at most this far */
export const TEXT_PAD_MIN = 10;
export const TEXT_PAD_MAX = 26;
/** the longest device name in a file name */
export const FILE_NAME_MAX = 40;

/** the level names written in the files (the files stay English, whatever the page's language) */
export const FILE_LEVEL_NAMES = ['Minimal', 'General', 'Detailed', 'Highly detailed'] as const;
/** what the pictures call a device without a name */
export const NO_NAME = 'This device';
export const MADE_WITH = 'Made with aGoldenSpecs';
export const BRAND = 'aGoldenSpecs';
export const LINKS_NOTE =
	'The "Official page" links open the part\'s page on its maker\'s website (the first match on that site).';
export const PICTURE_FOOT_NOTE = 'links to every part are in the .txt report';
/** how the pictures write the day the report was made */
export const DATE_OPTIONS: Intl.DateTimeFormatOptions = {
	year: 'numeric',
	month: 'long',
	day: 'numeric'
};

/** the pictures' JPEG quality */
export const PICTURE_QUALITY = 0.92;
export const SUMMARY_QUALITY = 0.93;

export const FONT_FAMILY = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';

/** The colours of both pictures: warm dark, gold, like the aGolden icons. */
export const COLORS = {
	/** the background's radial gradient, from the top centre out */
	bg: ['#2c2314', '#1a150d', '#100d08'],
	/** the gold gradient (icons, the brand, the rule under the header), top to bottom */
	gold: ['#f6cd70', '#ce9a3e'],
	glow: 'rgba(235,175,70,.55)',
	iconGlow: 'rgba(235,175,70,.6)',
	well: '#211a10',
	iconWell: '#17120b',
	wellLine: '#96702e',
	card: 'rgba(42,33,20,.92)',
	cardLine: 'rgba(150,112,46,.55)',
	pillLine: 'rgba(150,112,46,.7)',
	title: '#e3b341',
	name: '#f3ecdc',
	sub: '#d9ccb1',
	vendor: '#c9a35a',
	label: '#a99d86',
	value: '#ece3cf',
	side: '#b9ad95',
	foot: '#8f846f'
} as const;

/** The full picture: a header, then the sections as cards in two columns, each card in the shorter one. */
export const PICTURE = {
	width: 1600,
	pad: 48,
	gap: 24,
	columns: 2,
	head: 230,
	foot: 80,
	/** a card's top, above its first part: margin, the icon, space */
	cardTop: 30 + 64 + 18,
	cardBottom: 10,
	/** text starts this far in from a card's sides (both sides together) */
	inner: 56,
	nameFont: '700 27px',
	nameLine: 34,
	nameAfter: 4,
	vendorFont: '600 19px',
	vendorRow: 28,
	labelFont: '500 20px',
	labelWidth: 230,
	valueFont: '500 21px',
	/** where the value starts, from the label */
	valueAt: 250,
	valueLine: 28,
	fieldAfter: 4,
	partGap: 18,
	deviceFont: '800 54px',
	kindFont: '500 25px',
	/** the header's text leaves this much on the right for the brand and the date */
	headRight: 360,
	brandFont: '800 34px',
	sideFont: '600 21px',
	titleFont: '800 20px',
	footFont: '500 19px'
} as const;

/** The quick summary: phone-sized, a header, then one tile per section, two by two. */
export const SUMMARY = {
	width: 1080,
	pad: 44,
	gap: 20,
	tile: 214,
	head: 250,
	foot: 74,
	/** at most this many tiles */
	most: 10,
	deviceFont: '800 50px',
	deviceLine: 56,
	/** the device's name takes at most this many lines */
	deviceLines: 2,
	kindFont: '500 25px',
	titleFont: '800 19px',
	moreFont: '700 17px',
	nameFont: '700 27px',
	nameLine: 33,
	nameLines: 2,
	factFont: '500 21px',
	factLine: 29,
	/** facts longer than this are left out */
	factLongest: 34,
	factJoin: '  ·  ',
	brandFont: '800 24px',
	footFont: '500 19px'
} as const;

/** The summary's tiles come in this order (by section id, then by icon); the rest after them, as they came. */
export const SUMMARY_ORDER: readonly string[] = [
	'system',
	'os',
	'android',
	'cpu',
	'gpu',
	'ram',
	'disk',
	'display',
	'battery',
	'camera',
	'board',
	'net'
];
