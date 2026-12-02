// The numbers of taking in a picture. Data only: the released app's values.

/** pictures narrower or lower than this can't be looked up */
export const MIN_INPUT_PX = 24;
/** the copy sent to the search engines: long side and JPEG quality */
export const SEND_LONG = 1400;
export const SEND_QUALITY = 0.9;
/** the small picture History keeps: long side */
export const SMALL_LONG = 110;

/** following a link: the most fetched per address, the pictures tried on a page, the smallest one taken (px), and
 *  how much of a page is read */
export const LINK_GRAB_MAX = 60e6;
export const LINK_PAGE_PICTURES = 6;
export const LINK_MIN_PX = 200;
export const LINK_HTML_MAX = 3e6;

/** a dropped file is a picture by its type, or by its name */
export const PICTURE_NAME = /\.(jpe?g|png|webp|gif|avif|bmp)$/i;
/** the first web address in a text */
export const LINK_IN_TEXT = /https?:\/\/[^\s<>"']+/;
/** punctuation ending a sentence after a link, not part of it */
export const LINK_TAIL = /[.,;:!?)\]]+$/;
/** a pasted text that is only a web address */
export const ONLY_LINK = /^https?:\/\/\S+$/;
/** a text holding a web address somewhere */
export const HAS_LINK = /https?:\/\//;

/** the name a pasted picture gets */
export const PASTED_NAME = 'pasted.png';
/** a file name shown on the picture's card is cut to this many letters */
export const NAME_SHOWN_MAX = 40;

/** toasts (ms) */
export const OPENING_MS = 20000;
export const ERROR_MS = 6000;
