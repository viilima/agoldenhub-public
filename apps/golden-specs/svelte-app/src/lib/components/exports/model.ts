// The saved files' logic: their names, the text report, and where everything goes in the two pictures (lines wrapped
// with a measuring function passed in, cards placed, facts that fit). Pure: no canvas, no clock, no storage.
import {
	deviceIcon,
	fingerprint,
	type Level,
	LEVEL_FILE_NAMES,
	linkable,
	makerOf,
	minimalLines,
	partLink,
	visibleSections
} from '#lib/components/report/index.js';
import type { IconName, Part, Report, Section } from '#lib/contract/index.js';
import {
	CRLF,
	FILE_LEVEL_NAMES,
	FILE_NAME_MAX,
	LINKS_NOTE,
	MADE_WITH,
	NO_NAME,
	PICTURE,
	SUMMARY,
	SUMMARY_ORDER,
	TEXT_PAD_MAX,
	TEXT_PAD_MIN,
	TEXT_WIDTH
} from './presets.js';

/** how wide a text is in a font ("700 27px"): the canvas's measureText in the app, a stand-in in the tests */
export type Measure = (text: string, font: string) => number;

/** "2026-01-02": the day in a file name */
export function dayStamp(at: Date): string {
	const z = (n: number): string => String(n).padStart(2, '0');
	return `${String(at.getFullYear())}-${z(at.getMonth() + 1)}-${z(at.getDate())}`;
}

/** `<device>-<YYYY-MM-DD>`: the start of every saved file's name */
function deviceDay(r: Report, at: Date): string {
	const device =
		r.device.name
			.replace(/[^\p{L}\p{N}._-]+/gu, '-')
			.slice(0, FILE_NAME_MAX)
			.replace(/^[-.]+|-+$/g, '') || 'device';
	return `${device}-${dayStamp(at)}`;
}

/** the Minimal level's one section (its lines are no parts: no maker under them) */
export const MINIMAL_SECTION = 'min';

/** `<device>-<YYYY-MM-DD>-<level>`: the report's files' name without its ending */
export const fileBase = (r: Report, at: Date, level: Level): string =>
	`${deviceDay(r, at)}-${LEVEL_FILE_NAMES[level]}`;

/** `<device>-<YYYY-MM-DD>-summary.jpg`: the quick summary is the same at every level, so its name has none */
export const summaryName = (r: Report, at: Date): string => `${deviceDay(r, at)}-summary.jpg`;

/** "Made with aGoldenSpecs 1.2.0" ('' version in a plain browser: no number) */
export const madeWith = (version: string): string => [MADE_WITH, version].filter(Boolean).join(' ');

/** the sections a level shows; Minimal is one section of its lines */
export function sectionsAt(r: Report, level: Level): Section[] {
	if (level !== 0) return visibleSections(r, level);
	return [
		{
			id: MINIMAL_SECTION,
			title: FILE_LEVEL_NAMES[0],
			icon: 'system',
			parts: minimalLines(r).map((name) => ({ name, vendor: '', detail: 1, fields: [] }))
		}
	];
}

export interface TextOptions {
	/** when the report was read, as the user's system writes it */
	readonly scanned: string;
	/** the app's version ('' in a plain browser) */
	readonly version: string;
}

/** The text report: every part at the level with its fields and a link to its maker's page (CRLF, no BOM). */
export function reportText(r: Report, level: Level, o: TextOptions): string {
	if (level === 0) return [...minimalLines(r), '', madeWith(o.version)].join(CRLF);
	const rule = (ch: string): string => ch.repeat(TEXT_WIDTH);
	const d = r.device;
	const out = [
		`aGoldenSpecs — ${d.name}`,
		[d.kind, d.os].filter(Boolean).join(' · '),
		`${FILE_LEVEL_NAMES[level]} report · scanned ${o.scanned}`,
		rule('='),
		''
	];
	for (const sec of visibleSections(r, level)) {
		out.push(sec.title.toUpperCase(), rule('-'));
		for (const part of sec.parts) {
			out.push(part.name);
			const pad = Math.min(
				TEXT_PAD_MAX,
				Math.max(TEXT_PAD_MIN, ...part.fields.map((f) => f[0].length + 2))
			);
			for (const [label, value] of part.fields)
				out.push(`  ${`${label} `.padEnd(pad, '.')} ${value}`);
			if (linkable(sec.id, part)) {
				const link = partLink(part);
				if (link.maker)
					out.push(
						`  Official page (${link.maker}): ${link.url}`,
						`  ${link.maker} website: ${link.home}`
					);
				else out.push(`  Search: ${link.url}`);
			}
			out.push('');
		}
	}
	out.push(rule('='), madeWith(o.version), LINKS_NOTE);
	return out.join(CRLF);
}

/** the text as base64 UTF-8 bytes (what `saveFile` takes) */
export function base64Text(text: string): string {
	const bytes = new TextEncoder().encode(text);
	const CHUNK = 32768;
	let bin = '';
	for (let i = 0; i < bytes.length; i += CHUNK)
		bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
	return btoa(bin);
}

/**
 * The text in lines no wider than `maxWidth` (word by word); a word too wide for a line of its own is cut short
 * with "…".
 */
export function wrap(text: string, maxWidth: number, font: string, measure: Measure): string[] {
	const fits = (t: string): boolean => measure(t, font) <= maxWidth;
	const lines: string[] = [];
	let cur = '';
	for (const word of text.split(/\s+/)) {
		const t = cur ? `${cur} ${word}` : word;
		if (!fits(t) && cur) {
			lines.push(cur);
			cur = word;
		} else cur = t;
	}
	if (cur) lines.push(cur);
	return lines.map((line) => {
		let l = line;
		while (!fits(l) && l.length > 4) l = `${l.slice(0, -2)}…`;
		return l;
	});
}

/** the first line of the wrapped text ('' for none) */
const firstLine = (text: string, maxWidth: number, font: string, measure: Measure): string =>
	wrap(text, maxWidth, font, measure)[0] ?? '';

const kindLine = (r: Report): string => [r.device.kind, r.device.os].filter(Boolean).join(' · ');

/** one row of a card in the full picture */
export type PictureRow =
	| { readonly kind: 'name'; readonly lines: readonly string[] }
	| { readonly kind: 'vendor'; readonly text: string }
	| { readonly kind: 'field'; readonly label: string; readonly lines: readonly string[] }
	| { readonly kind: 'gap' };

export interface PictureCard {
	readonly section: Section;
	readonly rows: readonly PictureRow[];
	readonly x: number;
	/** from the top of the picture */
	readonly y: number;
	readonly width: number;
	readonly height: number;
}

export interface PictureLayout {
	readonly width: number;
	readonly height: number;
	readonly icon: IconName;
	/** the device's name, cut to one line */
	readonly title: string;
	/** kind · system, cut to one line */
	readonly subtitle: string;
	readonly cards: readonly PictureCard[];
}

/** a card's rows and height, for one section */
function cardRows(
	section: Section,
	width: number,
	measure: Measure
): { rows: PictureRow[]; height: number } {
	const P = PICTURE;
	const rows: PictureRow[] = [];
	let height: number = P.cardTop;
	for (const part of section.parts) {
		const name = wrap(part.name, width - P.inner, P.nameFont, measure);
		rows.push({ kind: 'name', lines: name });
		height += name.length * P.nameLine + P.nameAfter;
		const maker = section.id === MINIMAL_SECTION ? null : makerOf(part.vendor, part.name);
		if (maker || (part.vendor && section.id !== MINIMAL_SECTION)) {
			rows.push({ kind: 'vendor', text: maker ? maker.name : part.vendor });
			height += P.vendorRow;
		}
		for (const [label, value] of part.fields) {
			const lines = wrap(value, width - P.inner - P.valueAt, P.valueFont, measure);
			rows.push({
				kind: 'field',
				label: firstLine(label, P.labelWidth, P.labelFont, measure),
				lines
			});
			height += lines.length * P.valueLine + P.fieldAfter;
		}
		rows.push({ kind: 'gap' });
		height += P.partGap;
	}
	return { rows, height: height + P.cardBottom };
}

/** The full picture: every section at the level as a card, each placed in the column that is shorter so far. */
export function pictureLayout(r: Report, level: Level, measure: Measure): PictureLayout {
	const P = PICTURE;
	const width = (P.width - P.pad * 2 - P.gap * (P.columns - 1)) / P.columns;
	const columns: number[] = Array.from({ length: P.columns }, () => 0);
	const cards = sectionsAt(r, level).map((section): PictureCard => {
		const { rows, height } = cardRows(section, width, measure);
		const i = columns.indexOf(Math.min(...columns));
		const y = P.head + (columns[i] ?? 0);
		columns[i] = (columns[i] ?? 0) + height + P.gap;
		return { section, rows, x: P.pad + i * (width + P.gap), y, width, height };
	});
	const textWidth = P.width - P.pad * 2 - 160 - P.headRight;
	return {
		width: P.width,
		height: P.head + Math.max(...columns) + P.foot,
		icon: deviceIcon(r.device.kind),
		title: firstLine(r.device.name || NO_NAME, textWidth, P.deviceFont, measure),
		subtitle: firstLine(kindLine(r), textWidth, P.kindFont, measure),
		cards
	};
}

/** where a section's tile comes in the summary: its id's place, else its icon's (just after), else after them all */
function rank(s: Section): number {
	const byId = SUMMARY_ORDER.indexOf(s.id);
	if (byId >= 0) return byId;
	const byIcon = SUMMARY_ORDER.indexOf(s.icon);
	return byIcon >= 0 ? byIcon + 0.5 : 50;
}

/** The summary's sections: General parts with their General fields only (the General level), the headline ones first, at most 10. */
export function summarySections(r: Report): Section[] {
	return visibleSections(r, 1)
		.map((s, i) => ({ s, i }))
		.sort((a, b) => rank(a.s) - rank(b.s) || a.i - b.i)
		.slice(0, SUMMARY.most)
		.map((x) => x.s);
}

/**
 * The short facts under a tile's name, joined with " · " on as few lines as they fit (at most two); a fact too
 * long or too wide is left out.
 */
export function factLines(
	values: readonly string[],
	maxWidth: number,
	font: string,
	measure: Measure
): string[] {
	const fits = (t: string): boolean => measure(t, font) <= maxWidth;
	const lines: string[] = [];
	let cur = '';
	for (const fact of values.filter((v) => v && v.length <= SUMMARY.factLongest)) {
		const t = cur ? `${cur}${SUMMARY.factJoin}${fact}` : fact;
		if (fits(t)) cur = t;
		else {
			if (cur) lines.push(cur);
			cur = fits(fact) ? fact : '';
			if (lines.length >= 2) break;
		}
	}
	if (cur && lines.length < 2) lines.push(cur);
	return lines;
}

export interface SummaryTile {
	readonly section: Section;
	readonly x: number;
	readonly y: number;
	readonly title: string;
	/** "+2 more" when the section has more parts than the one shown, else '' */
	readonly more: string;
	/** the pill's width around `more` */
	readonly moreWidth: number;
	/** the first part's name, at most two lines */
	readonly name: readonly string[];
	/** its facts: two lines under a one-line name, one under a two-line name */
	readonly facts: readonly string[];
}

export interface SummaryLayout {
	readonly width: number;
	readonly height: number;
	readonly tileWidth: number;
	readonly icon: IconName;
	/** the device's name, at most two lines */
	readonly title: readonly string[];
	readonly subtitle: string;
	readonly tiles: readonly SummaryTile[];
}

function tileOf(
	section: Section,
	part: Part,
	x: number,
	y: number,
	inner: number,
	m: Measure
): SummaryTile {
	const S = SUMMARY;
	const more = section.parts.length > 1 ? `+${String(section.parts.length - 1)} more` : '';
	const name = wrap(part.name, inner, S.nameFont, m);
	if (name.length > S.nameLines) {
		name.length = S.nameLines;
		name[S.nameLines - 1] = `${(name[S.nameLines - 1] ?? '').replace(/.{2}$/, '')}…`;
	}
	const facts = factLines(
		part.fields.map((f) => f[1]),
		inner,
		S.factFont,
		m
	).slice(0, name.length > 1 ? 1 : 2);
	return {
		section,
		x,
		y,
		title: firstLine(section.title.toUpperCase(), inner - 120, S.titleFont, m),
		more,
		moreWidth: more ? m(more, S.moreFont) + 22 : 0,
		name,
		facts
	};
}

/** The quick summary: the device, then one tile per headline section, two by two. */
export function summaryLayout(r: Report, measure: Measure): SummaryLayout {
	const S = SUMMARY;
	const tileWidth = (S.width - S.pad * 2 - S.gap) / 2;
	const inner = tileWidth - 48;
	const tiles: SummaryTile[] = [];
	summarySections(r).forEach((section, n) => {
		const part = section.parts[0];
		if (!part) return;
		const x = S.pad + (n % 2) * (tileWidth + S.gap);
		const y = S.head + Math.floor(n / 2) * (S.tile + S.gap);
		tiles.push(tileOf(section, part, x, y, inner, measure));
	});
	const rows = Math.ceil(tiles.length / 2);
	const textWidth = S.width - S.pad * 2 - 160;
	return {
		width: S.width,
		height: S.head + rows * S.tile + Math.max(0, rows - 1) * S.gap + S.foot,
		tileWidth,
		icon: deviceIcon(r.device.kind),
		title: wrap(r.device.name || NO_NAME, textWidth, S.deviceFont, measure).slice(0, S.deviceLines),
		subtitle: firstLine(kindLine(r), textWidth, S.kindFont, measure),
		tiles
	};
}

/** the folder a saved file went to, from the path the host gave back ('' when it gave none) */
export function folderOf(path: string): string {
	const i = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'));
	return i > 0 ? path.slice(0, i) : '';
}

export interface AutoSaveFacts {
	/** the switch in Settings */
	readonly on: boolean;
	/** in the app (a plain browser would download a file at every visit) */
	readonly host: boolean;
	/** the last saved report's fingerprint */
	readonly savedPrint: string;
}

/** save a report by itself? Only when the switch is on, in the app, and the hardware isn't the last saved one's */
export const shouldAutoSave = (r: Report, f: AutoSaveFacts): boolean =>
	f.on && f.host && f.savedPrint !== fingerprint(r);
