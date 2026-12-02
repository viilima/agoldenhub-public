// Which web addresses are pictures, which to leave alone, and how pages name their pictures. Data only.

/** Hosts never worth fetching: search engines, trackers, the big platforms' own furniture. */
export const SKIP_HOST =
	/(^|\.)(google\.[a-z.]{2,6}|gstatic\.com|googleapis\.com|googletagmanager\.com|google-analytics\.com|doubleclick\.net|yandex\.[a-z.]{2,6}|yandex\.net|yastatic\.net|ya\.ru|bing\.com|bing\.net|microsoft\.com|msn\.com|live\.com|tineye\.com|saucenao\.com|iqdb\.org|w3\.org|schema\.org|gravatar\.com|youtube\.com|youtu\.be|apple\.com|mozilla\.org|cloudflare\.com|cloudflareinsights\.com|facebook\.net|recaptcha\.net|hcaptcha\.com|adobe\.com|amazon-adsystem\.com|scorecardresearch\.com)$/i;
/** Google hosts that serve people's pictures, kept although SKIP_HOST would drop them. */
export const KEEP_HOST = /googleusercontent\.com$|blogspot\.com$/i;

/** A path ending in a picture extension. */
export const IMG_EXT = /\.(jpe?g|jfif|png|webp|gif|avif|bmp|tiff?)(?:$|[?#:!&])/i;
/** Hosts that serve nothing but pictures. */
export const IMG_HOST =
	/(^|\.)(pbs\.twimg\.com|i\.redd\.it|preview\.redd\.it|i\.imgur\.com|i\.pinimg\.com|media\.tumblr\.com|upload\.wikimedia\.org|live\.staticflickr\.com|cdn\.discordapp\.com|media\.discordapp\.net|images-wixmp-[a-z0-9]+\.wixmp\.com|cdn[ab]?\.artstation\.com|img\.ifunny\.co|img-9gag-fun\.9cache\.com|i\.ytimg\.com|images\.unsplash\.com|[a-z0-9-]+\.googleusercontent\.com|blogger\.googleusercontent\.com|[a-z0-9]+\.bp\.blogspot\.com)$/i;
/** A query asking for a picture format. */
export const IMG_QUERY = /[?&](format|fm)=(jpe?g|png|webp)/i;
/** Addresses of icons, avatars, ads and other page furniture. */
export const JUNK =
	/favicon|sprite|\/emoji|\/emote|\/icons?\/|avatar|logo|badge|placeholder|spacer|pixel\.gif|blank\.gif|loading|\/flags?\/|smil(e|ies)|\.svg(?:$|\?)|\.ico(?:$|\?)|\/ads?\/|banner/i;

/** Discord query keys that shrink or re-encode a picture. */
export const DISCORD_SIZE_KEYS = ['width', 'height', 'format', 'quality'] as const;
/** Query keys (any case) that ask a picture server for a smaller or cropped copy. */
export const SIZE_QUERY_KEYS = [
	'w',
	'h',
	'width',
	'height',
	'size',
	'resize',
	'fit',
	'crop',
	'quality',
	'q',
	'dpr',
	'auto',
	'scale',
	'maxwidth',
	'maxheight',
	'max-w',
	'max-h',
	'tr',
	'imwidth',
	'sw',
	'sh',
	'impolicy',
	'downsize',
	'thumb',
	'thumbnail',
	'strip'
] as const;

/** Bigger versions tried before the address itself. */
export const MAX_UPGRADES = 3;

/*
 * Reading a page: each tag is found first (no `<` inside, at most 4000 characters), then its attributes are looked at inside
 * it. Patterns with two open-ended runs over a whole page (`<meta[^>]+…[^>]+…`) take cubic time on hostile HTML and
 * would freeze the page; these stay linear.
 */
/** how much of a page is read at most */
export const MAX_HTML = 3_000_000;
export const META_TAG = /<meta\b[^<>]{0,4000}>/gi;
/** a `<meta>` naming the page's picture: og:image or twitter:image, in either attribute order */
export const META_IS_IMAGE =
	/\s(?:property|name)=["'](?:og:image(?::secure_url|:url)?|twitter:image(?::src)?)["']/i;
export const META_CONTENT = /\scontent=["']([^"']+)["']/i;
/** `<link rel="image_src" href="…">` */
export const LINK_TAG = /<link\b[^<>]{0,4000}>/gi;
export const LINK_IS_IMAGE = /\srel=["']image_src["']/i;
export const HREF = /\shref=["']([^"']+)["']/i;
/** Picture addresses in JSON on the page, under keys sites use for them. */
export const JSON_IMAGE =
	/"(?:contentUrl|image|url|src|original|full|large|hd_url|file_url|large_file_url|source)"\s*:\s*"(https?:[^"]{1,1500}?\.(?:jpe?g|png|webp|gif|avif)[^"]{0,1500})"/gi;
/** Links straight to a picture file: an `<a>` tag, then its href. */
export const ANCHOR_TAG = /<a\b[^<>]{0,4000}>/gi;
export const HREF_IMAGE = /\shref=["']([^"']+\.(?:jpe?g|png|webp|gif|avif|bmp)(?:\?[^"']*)?)["']/i;
/** `<img>` and `<source>` tags. */
export const IMG_TAG = /<(?:img|source)\b[^<>]{0,4000}>/gi;
/** Attributes of an `<img>` that hold its address, the full-size ones first. */
export const IMG_ATTRS = [
	'data-full',
	'data-original',
	'data-orig-file',
	'data-large-file',
	'data-zoom-src',
	'data-src',
	'data-lazy-src',
	'src'
] as const;
/** Any other picture address written out on the page, escaped (`https:\/\/…`) or not. */
export const LOOSE_IMAGE =
	/https?:\\?\/\\?\/[^\s"'<>\\)]{1,1500}?\.(?:jpe?g|png|webp)(?:\?[^\s"'<>\\)]{0,1500})?/gi;
/** Loose addresses read per page at most. */
export const LOOSE_MAX = 400;
/** Longer addresses are dropped. */
export const MAX_URL_LENGTH = 1500;
/** An `<img src>` declared narrower than this is a thumbnail. */
export const TINY_WIDTH = 120;

/** How likely each kind of mention names the full-size picture. */
export const SCORE = {
	meta: 9,
	link: 8,
	json: 7,
	anchor: 7,
	attr: 6,
	srcset: 6,
	src: 4,
	tinySrc: 1,
	loose: 3
} as const;
/** Addresses that say "big" gain BIG_BONUS; those that say "small" lose SMALL_PENALTY. */
export const BIG_HINT = /orig|full|large|max|raw|source|[^a-z]hd[^a-z]|4k|2048|1920|3840/i;
export const SMALL_HINT = /thumb|small|tiny|preview|[^a-z]\d{2,3}x\d{2,3}[^0-9]|[_-]s\.|[_-]t\./i;
export const BIG_BONUS = 1.5;
export const SMALL_PENALTY = 2;
