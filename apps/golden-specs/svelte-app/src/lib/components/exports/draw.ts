// Drawing the two pictures from their layouts (model.ts) onto a canvas, and turning it into JPEG bytes. Where things go
// is decided in model.ts; this file only paints.
import { ICON_PATHS, type Level } from '#lib/components/report/index.js';
import type { IconName, Report } from '#lib/contract/index.js';
import {
	madeWith,
	type Measure,
	type PictureLayout,
	pictureLayout,
	type SummaryLayout,
	summaryLayout
} from './model.js';
import {
	BRAND,
	COLORS,
	FILE_LEVEL_NAMES,
	FONT_FAMILY,
	JPEG_MIME,
	PICTURE,
	PICTURE_FOOT_NOTE,
	PICTURE_QUALITY,
	SUMMARY,
	SUMMARY_QUALITY
} from './presets.js';

/** the part of a canvas's 2D context the pictures use (a stand-in in the tests) */
export type Pen = Pick<
	CanvasRenderingContext2D,
	| 'arcTo'
	| 'beginPath'
	| 'closePath'
	| 'createLinearGradient'
	| 'createRadialGradient'
	| 'fill'
	| 'fillRect'
	| 'fillStyle'
	| 'fillText'
	| 'font'
	| 'lineCap'
	| 'lineJoin'
	| 'lineWidth'
	| 'measureText'
	| 'moveTo'
	| 'restore'
	| 'save'
	| 'scale'
	| 'shadowBlur'
	| 'shadowColor'
	| 'stroke'
	| 'strokeStyle'
	| 'textAlign'
	| 'textBaseline'
	| 'translate'
>;

/** what the pictures say besides the report */
export interface PictureWords {
	/** the day the report was made, as the user's system writes it */
	readonly date: string;
	/** the app's version ('' in a plain browser) */
	readonly version: string;
}

const font = (weight: string): string => `${weight} ${FONT_FAMILY}`;

function roundRect(pen: Pen, x: number, y: number, w: number, h: number, r: number): void {
	pen.beginPath();
	pen.moveTo(x + r, y);
	pen.arcTo(x + w, y, x + w, y + h, r);
	pen.arcTo(x + w, y + h, x, y + h, r);
	pen.arcTo(x, y + h, x, y, r);
	pen.arcTo(x, y, x + w, y, r);
	pen.closePath();
}

/** a filled rounded box (its outline is the caller's: `stroke()` next) */
function box(
	pen: Pen,
	x: number,
	y: number,
	size: readonly [number, number],
	r: number,
	fill: string
): void {
	roundRect(pen, x, y, size[0], size[1], r);
	pen.fillStyle = fill;
	pen.fill();
}

function gold(pen: Pen, y0: number, y1: number): CanvasGradient {
	const g = pen.createLinearGradient(0, y0, 0, y1);
	g.addColorStop(0, COLORS.gold[0]);
	g.addColorStop(1, COLORS.gold[1]);
	return g;
}

function drawIcon(
	pen: Pen,
	name: IconName,
	x: number,
	y: number,
	size: number,
	color: CanvasGradient
): void {
	pen.save();
	pen.translate(x, y);
	pen.scale(size / 24, size / 24);
	pen.strokeStyle = color;
	pen.lineWidth = 1.6;
	pen.lineCap = 'round';
	pen.lineJoin = 'round';
	pen.stroke(new Path2D(ICON_PATHS[name]));
	pen.restore();
}

/** the gold-glowing icon in its dark rounded well */
function iconWell(
	pen: Pen,
	name: IconName,
	at: {
		x: number;
		y: number;
		well: number;
		radius: number;
		inset: number;
		line: number;
		fill: string;
	},
	glow: { color: string; blur: number }
): void {
	box(pen, at.x, at.y, [at.well, at.well], at.radius, at.fill);
	pen.strokeStyle = COLORS.wellLine;
	pen.lineWidth = at.line;
	pen.stroke();
	pen.shadowColor = glow.color;
	pen.shadowBlur = glow.blur;
	const size = at.well - at.inset * 2;
	const top = at.y + at.inset;
	drawIcon(pen, name, at.x + at.inset, top, size, gold(pen, top, top + size));
	pen.shadowBlur = 0;
}

function background(pen: Pen, w: number, h: number, inner: number, reach: number): void {
	const bg = pen.createRadialGradient(w * 0.5, 0, inner, w * 0.5, h * reach, Math.max(w, h));
	bg.addColorStop(0, COLORS.bg[0]);
	bg.addColorStop(0.5, COLORS.bg[1]);
	bg.addColorStop(1, COLORS.bg[2]);
	pen.fillStyle = bg;
	pen.fillRect(0, 0, w, h);
	pen.textBaseline = 'alphabetic';
}

/** a card's frame */
function cardFrame(pen: Pen, x: number, y: number, w: number, h: number, r: number): void {
	box(pen, x, y, [w, h], r, COLORS.card);
	pen.strokeStyle = COLORS.cardLine;
	pen.lineWidth = 2;
	pen.stroke();
}

/** The full picture: header, the cards, the line at the bottom. */
export function drawPicture(pen: Pen, l: PictureLayout, level: Level, words: PictureWords): void {
	const P = PICTURE;
	const W = l.width;
	const H = l.height;
	background(pen, W, H, 50, 0.3);
	iconWell(
		pen,
		l.icon,
		{ x: P.pad, y: 40, well: 120, radius: 26, inset: 24, line: 3, fill: COLORS.well },
		{ color: COLORS.glow, blur: 18 }
	);
	pen.font = font(P.deviceFont);
	pen.fillStyle = COLORS.name;
	pen.fillText(l.title, P.pad + 150, 100);
	pen.font = font(P.kindFont);
	pen.fillStyle = COLORS.sub;
	pen.fillText(l.subtitle, P.pad + 150, 142);
	pen.textAlign = 'right';
	pen.font = font(P.brandFont);
	pen.fillStyle = gold(pen, 70, 104);
	pen.fillText(BRAND, W - P.pad, 96);
	pen.font = font(P.sideFont);
	pen.fillStyle = COLORS.side;
	pen.fillText(`${FILE_LEVEL_NAMES[level]} report`, W - P.pad, 128);
	pen.fillText(words.date, W - P.pad, 156);
	pen.textAlign = 'left';
	pen.fillStyle = gold(pen, 0, 1);
	pen.fillRect(P.pad, 196, W - P.pad * 2, 2);

	for (const c of l.cards) {
		const { x, y } = c;
		cardFrame(pen, x, y, c.width, c.height, 22);
		iconWell(
			pen,
			c.section.icon,
			{ x: x + 24, y: y + 26, well: 64, radius: 16, inset: 10, line: 2, fill: COLORS.iconWell },
			{ color: COLORS.iconGlow, blur: 12 }
		);
		pen.font = font(P.titleFont);
		pen.fillStyle = COLORS.title;
		pen.fillText(c.section.title.toUpperCase(), x + 106, y + 66);
		let cy = y + P.cardTop;
		for (const row of c.rows) {
			if (row.kind === 'name') {
				pen.font = font(P.nameFont);
				pen.fillStyle = COLORS.name;
				for (const line of row.lines) {
					cy += 30;
					pen.fillText(line, x + 28, cy);
					cy += 4;
				}
				cy += 4;
			} else if (row.kind === 'vendor') {
				pen.font = font(P.vendorFont);
				pen.fillStyle = COLORS.vendor;
				cy += 22;
				pen.fillText(row.text, x + 28, cy);
				cy += 6;
			} else if (row.kind === 'field') {
				pen.font = font(P.labelFont);
				pen.fillStyle = COLORS.label;
				pen.fillText(row.label, x + 28, cy + 24);
				pen.font = font(P.valueFont);
				pen.fillStyle = COLORS.value;
				row.lines.forEach((line, i) => {
					pen.fillText(line, x + 28 + P.valueAt, cy + 24 + i * P.valueLine);
				});
				cy += row.lines.length * P.valueLine + P.fieldAfter;
			} else cy += P.partGap;
		}
	}
	pen.font = font(P.footFont);
	pen.fillStyle = COLORS.foot;
	pen.textAlign = 'center';
	pen.fillText(`${madeWith(words.version)} · ${PICTURE_FOOT_NOTE}`, W / 2, H - 34);
}

/** The quick summary: header, one tile per section, the brand and the date at the bottom. */
export function drawSummary(pen: Pen, l: SummaryLayout, words: PictureWords): void {
	const S = SUMMARY;
	const W = l.width;
	const H = l.height;
	background(pen, W, H, 40, 0.25);
	iconWell(
		pen,
		l.icon,
		{ x: S.pad, y: 44, well: 132, radius: 30, inset: 28, line: 3, fill: COLORS.well },
		{ color: COLORS.glow, blur: 20 }
	);
	pen.font = font(S.deviceFont);
	pen.fillStyle = COLORS.name;
	const two = l.title.length > 1;
	l.title.forEach((line, i) => {
		pen.fillText(line, S.pad + 160, (two ? 88 : 108) + i * S.deviceLine);
	});
	pen.font = font(S.kindFont);
	pen.fillStyle = COLORS.sub;
	pen.fillText(l.subtitle, S.pad + 160, two ? 180 : 150);
	pen.fillStyle = gold(pen, 0, 1);
	pen.fillRect(S.pad, 214, W - S.pad * 2, 2);

	for (const t of l.tiles) {
		const { x, y } = t;
		cardFrame(pen, x, y, l.tileWidth, S.tile, 24);
		iconWell(
			pen,
			t.section.icon,
			{ x: x + 24, y: y + 22, well: 58, radius: 15, inset: 9, line: 2, fill: COLORS.iconWell },
			{ color: COLORS.iconGlow, blur: 12 }
		);
		pen.font = font(S.titleFont);
		pen.fillStyle = COLORS.title;
		pen.fillText(t.title, x + 98, y + 58);
		if (t.more) {
			const left = x + l.tileWidth - 24 - t.moreWidth;
			box(pen, left, y + 34, [t.moreWidth, 32], 16, COLORS.iconWell);
			pen.strokeStyle = COLORS.pillLine;
			pen.lineWidth = 1.5;
			pen.stroke();
			pen.font = font(S.moreFont);
			pen.fillStyle = COLORS.sub;
			pen.fillText(t.more, left + 11, y + 56);
		}
		pen.font = font(S.nameFont);
		pen.fillStyle = COLORS.name;
		t.name.forEach((line, i) => {
			pen.fillText(line, x + 24, y + 118 + i * S.nameLine);
		});
		pen.font = font(S.factFont);
		pen.fillStyle = COLORS.side;
		t.facts.forEach((line, i) => {
			pen.fillText(line, x + 24, y + 118 + t.name.length * S.nameLine + 2 + i * S.factLine);
		});
	}
	pen.font = font(S.brandFont);
	pen.fillStyle = gold(pen, H - 54, H - 30);
	pen.textAlign = 'left';
	pen.fillText(BRAND, S.pad, H - 32);
	pen.font = font(S.footFont);
	pen.fillStyle = COLORS.foot;
	pen.textAlign = 'right';
	pen.fillText(words.date, W - S.pad, H - 32);
	pen.textAlign = 'left';
}

/** a measuring function from a pen */
export const measureWith =
	(pen: Pen): Measure =>
	(text, weight) => {
		pen.font = font(weight);
		return pen.measureText(text).width;
	};

/** a canvas to measure on, then to draw on once its size is known; throws when the browser can't draw */
function canvas(): { el: HTMLCanvasElement; pen: CanvasRenderingContext2D } {
	const el = document.createElement('canvas');
	const pen = el.getContext('2d');
	if (!pen) throw new Error('canvas');
	return { el, pen };
}

/** the JPEG's bytes, base64; a browser that refuses the canvas (too big) gives none: then it is the `canvas` error */
function jpegOf(el: HTMLCanvasElement, quality: number): string {
	const b64 = el.toDataURL(JPEG_MIME, quality).split(',')[1] ?? '';
	if (!b64) throw new Error('canvas');
	return b64;
}

/** the full picture of the report at the level, as base64 JPEG bytes */
export function pictureJpeg(r: Report, level: Level, words: PictureWords): string {
	const { el, pen } = canvas();
	const layout = pictureLayout(r, level, measureWith(pen));
	el.width = layout.width;
	el.height = layout.height;
	drawPicture(pen, layout, level, words);
	return jpegOf(el, PICTURE_QUALITY);
}

/** the quick summary picture, as base64 JPEG bytes */
export function summaryJpeg(r: Report, words: PictureWords): string {
	const { el, pen } = canvas();
	const layout = summaryLayout(r, measureWith(pen));
	el.width = layout.width;
	el.height = layout.height;
	drawSummary(pen, layout, words);
	return jpegOf(el, SUMMARY_QUALITY);
}
