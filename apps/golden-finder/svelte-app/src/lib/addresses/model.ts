// Web addresses: which are pictures, which to skip, the bigger versions sites serve, and the pictures a page names.
import {
	ANCHOR_TAG,
	BIG_BONUS,
	BIG_HINT,
	DISCORD_SIZE_KEYS,
	IMG_ATTRS,
	IMG_EXT,
	IMG_HOST,
	IMG_QUERY,
	IMG_TAG,
	JSON_IMAGE,
	JUNK,
	KEEP_HOST,
	HREF,
	HREF_IMAGE,
	LINK_IS_IMAGE,
	LINK_TAG,
	LOOSE_IMAGE,
	LOOSE_MAX,
	MAX_HTML,
	MAX_UPGRADES,
	MAX_URL_LENGTH,
	META_CONTENT,
	META_IS_IMAGE,
	META_TAG,
	SCORE,
	SIZE_QUERY_KEYS,
	SKIP_HOST,
	SMALL_HINT,
	SMALL_PENALTY,
	TINY_WIDTH
} from './rules.js';

/** A picture named on a page, with how likely it is the full-size one. */
export interface PageImage {
	readonly url: string;
	readonly score: number;
}

function parse(u: string): URL | null {
	try {
		return new URL(u);
	} catch {
		return null;
	}
}

/** The host without `www.`, or '' when the address isn't one. */
export function hostOf(u: string): string {
	return parse(u)?.hostname.replace(/^www\./, '') ?? '';
}

/** Does this address look like a picture (by extension, picture-only host or format query)? */
export function looksImage(u: string): boolean {
	const x = parse(u);
	return !!x && (IMG_EXT.test(x.pathname) || IMG_HOST.test(x.hostname) || IMG_QUERY.test(x.search));
}

/** Should this address be left alone (a search engine, a tracker, or not an address at all)? */
export function skipped(u: string): boolean {
	const x = parse(u);
	return !x || (SKIP_HOST.test(x.hostname) && !KEEP_HOST.test(x.hostname));
}

const SIZE_KEYS: ReadonlySet<string> = new Set(SIZE_QUERY_KEYS);

/** Bigger versions of a picture's address that its site is known to serve, best guess first (at most three), then
 *  the address itself. */
export function upgrades(u: string): string[] {
	const x = parse(u);
	if (!x) return [u];
	const out: string[] = [];
	const h = x.hostname;
	const p = x.pathname;
	const o = x.origin;
	const add = (v: string): void => {
		// x.href too: the address itself written another way (upper-case host, default port) is no upgrade
		if (v && v !== u && v !== x.href && !out.includes(v)) out.push(v);
	};
	const edit = (fn: (y: URL) => void): void => {
		const y = new URL(u);
		fn(y);
		add(y.href);
	};

	if (/pbs\.twimg\.com$/.test(h) && p.startsWith('/media/')) {
		edit((y) => {
			const m = /^(\/media\/[^.:?]+)(?:\.(\w+))?(?::\w+)?$/.exec(y.pathname);
			if (m?.[1]) {
				y.pathname = m[1];
				const format = m[2] || y.searchParams.get('format') || 'jpg';
				y.searchParams.set('format', format.replace('jpeg', 'jpg'));
			}
			y.searchParams.set('name', 'orig');
		});
		edit((y) => {
			y.searchParams.set('name', '4096x4096');
		});
	}
	if (h === 'preview.redd.it') add(`https://i.redd.it${p}`);
	if (h === 'i.imgur.com') {
		const m = /^\/([A-Za-z0-9]{7})[sbtmlh]\.(\w+)$/.exec(p);
		if (m) add(`https://i.imgur.com/${m[1] ?? ''}.${m[2] ?? ''}`);
	}
	if (/pinimg\.com$/.test(h)) {
		const m = /^\/(?:\d+x(?:\d+)?(?:_RS)?|\d+x)\/(.+)$/.exec(p);
		if (m) add(`https://i.pinimg.com/originals/${m[1] ?? ''}`);
	}
	if (/discordapp\.(net|com)$/.test(h)) {
		edit((y) => {
			for (const k of DISCORD_SIZE_KEYS) y.searchParams.delete(k);
		});
	}
	if (/wikimedia\.org$/.test(h)) {
		const m = /^(\/wikipedia\/[^/]+)\/thumb\/(.+?)\/[^/]+$/.exec(p);
		if (m) add(`https://upload.wikimedia.org${m[1] ?? ''}/${m[2] ?? ''}`);
	}
	if (/tumblr\.com$/.test(h)) {
		const m = /^(.*_)(\d{2,4})(\.\w+)$/.exec(p);
		if (m && Number(m[2]) < 1280) add(`${o}${m[1] ?? ''}1280${m[3] ?? ''}`);
	}
	if (/googleusercontent\.com$|ggpht\.com$/.test(h)) {
		const m = /^(.*?)=[swh]\d[^/]*$/.exec(p);
		if (m) add(`${o}${m[1] ?? ''}=s0`);
	}
	if (/blogspot\.com$|googleusercontent\.com$/.test(h)) {
		const m = /^(.*\/)(?:s\d+(?:-[a-z0-9-]+)?|w\d+-h\d+(?:-[a-z0-9-]+)?)(\/[^/]+)$/.exec(p);
		if (m) add(`${o}${m[1] ?? ''}s0${m[2] ?? ''}`);
	}
	if (/staticflickr\.com$/.test(h)) {
		// lazy: a greedy start would swallow a size suffix that is also hex (_b, _c, _d…) into the secret
		const m = /^(.*?_[0-9a-f]+)(?:_[a-z0-9]{1,2})?(\.\w+)$/.exec(p);
		if (m) add(`${o}${m[1] ?? ''}_b${m[2] ?? ''}`);
	}
	if (/ytimg\.com$/.test(h)) {
		const m = /^(\/vi(?:_webp)?\/[^/]+\/)[a-z0-9]+(\.\w+)$/.exec(p);
		if (m) add(`${o}${m[1] ?? ''}maxresdefault${m[2] ?? ''}`);
	}
	if (/artstation\.com$/.test(h)) {
		const m = /^(.*\/)(?:small|smaller_square|medium|large)(\/[^/]+)$/.exec(p);
		if (m) {
			add(`${o}${m[1] ?? ''}4k${m[2] ?? ''}${x.search}`);
			add(`${o}${m[1] ?? ''}large${m[2] ?? ''}${x.search}`);
		}
	}
	if (/9cache\.com$/.test(h)) {
		const m = /^(\/photo\/[A-Za-z0-9]+)_(?:460s|460swp|700b)(?:v\d)?\.\w+$/.exec(p);
		if (m) add(`${o}${m[1] ?? ''}_700b.jpg`);
	}
	if (/cloudinary\.com$/.test(h) || p.includes('/image/upload/')) {
		const m = /^(.*\/upload\/)(?:[a-z]{1,3}_[^/]+\/)+(.*)$/.exec(p);
		if (m) add(`${o}${m[1] ?? ''}${m[2] ?? ''}`);
	}
	{
		// WordPress sizes: photo-300x200.jpg
		const m = /^(.*)-\d{2,4}x\d{2,4}(\.(?:jpe?g|png|webp|gif))$/i.exec(p);
		if (m) add(`${o}${m[1] ?? ''}${m[2] ?? ''}`);
	}
	{
		// WordPress's own big-picture copy: photo-scaled.jpg
		const m = /^(.*)-scaled(\.(?:jpe?g|png|webp))$/i.exec(p);
		if (m) add(`${o}${m[1] ?? ''}${m[2] ?? ''}`);
	}
	{
		// Shopify sizes: photo_300x.jpg, photo_grande.jpg
		const m =
			/^(.*)_(?:\d{2,4}x\d{0,4}|small|medium|large|grande|compact|thumb|pico|icon)(\.(?:jpe?g|png|webp|gif))$/i.exec(
				p
			);
		if (m && (h + p).includes('shopify')) add(`${o}${m[1] ?? ''}${m[2] ?? ''}${x.search}`);
	}
	if (x.search) {
		const y = new URL(u);
		const keys = [...y.searchParams.keys()].filter((k) => SIZE_KEYS.has(k.toLowerCase()));
		for (const k of keys) y.searchParams.delete(k);
		if (keys.length) add(y.href);
	}
	return [...out.slice(0, MAX_UPGRADES), u];
}

/** The value of attribute `name` in one tag. Preceded by white space, so `src` never reads `data-src`. */
function attrOf(tag: string, name: string): string | undefined {
	return new RegExp(`\\s${name}=["']([^"']+)["']`, 'i').exec(tag)?.[1];
}

/** The widest address of a srcset (its last one when widths tie or are missing). */
function largestOf(srcset: string): string | null {
	let top: string | null = null;
	let tw = -1;
	for (const part of srcset.split(',')) {
		const [u, d] = part.trim().split(/\s+/);
		const n = parseFloat(d ?? '') || 0;
		if (u && n >= tw) {
			tw = n;
			top = u;
		}
	}
	return top;
}

/** Pictures named on a web page at `base`, likeliest full-size first, at most `per`. */
export function pageImages(html: string, base: string, per: number): PageImage[] {
	const page = html.slice(0, MAX_HTML);
	const found = new Map<string, number>();
	const put = (raw: string, score: number): void => {
		let u: string;
		try {
			u = new URL(raw.replace(/&amp;/g, '&').trim(), base).href;
		} catch {
			return;
		}
		if (!/^https?:/.test(u) || u.length > MAX_URL_LENGTH || JUNK.test(u) || skipped(u)) return;
		found.set(u, Math.max(found.get(u) ?? 0, score));
	};

	for (const m of page.matchAll(META_TAG)) {
		if (!META_IS_IMAGE.test(m[0])) continue;
		const c = META_CONTENT.exec(m[0]);
		if (c?.[1]) put(c[1], SCORE.meta);
	}
	for (const m of page.matchAll(LINK_TAG)) {
		const h = LINK_IS_IMAGE.test(m[0]) ? HREF.exec(m[0]) : null;
		if (h?.[1]) put(h[1], SCORE.link);
	}
	for (const m of page.matchAll(JSON_IMAGE)) {
		const v = (m[1] ?? '')
			.replace(/\\\//g, '/')
			.replace(/\\u002[fF]/g, '/')
			.replace(/\\u0026/g, '&');
		put(v, SCORE.json);
	}
	for (const m of page.matchAll(ANCHOR_TAG)) {
		const h = HREF_IMAGE.exec(m[0]);
		if (h?.[1]) put(h[1], SCORE.anchor);
	}
	for (const m of page.matchAll(IMG_TAG)) {
		const t = m[0];
		const w = Number(/\swidth=["']?(\d+)/i.exec(t)?.[1] ?? 0);
		for (const at of IMG_ATTRS) {
			const v = attrOf(t, at);
			if (v && !v.startsWith('data:')) {
				put(v, at !== 'src' ? SCORE.attr : w && w < TINY_WIDTH ? SCORE.tinySrc : SCORE.src);
			}
		}
		const ss = attrOf(t, 'srcset') ?? attrOf(t, 'data-srcset');
		const top = ss ? largestOf(ss) : null;
		if (top) put(top, SCORE.srcset);
	}
	let n = 0;
	for (const m of page.matchAll(LOOSE_IMAGE)) {
		if (n++ >= LOOSE_MAX) break;
		put(m[0].replace(/\\\//g, '/'), SCORE.loose);
	}

	const list = [...found].map(([url, score]) => ({
		url,
		score: score + (BIG_HINT.test(url) ? BIG_BONUS : 0) - (SMALL_HINT.test(url) ? SMALL_PENALTY : 0)
	}));
	list.sort((a, b) => b.score - a.score);
	return list.slice(0, per);
}
