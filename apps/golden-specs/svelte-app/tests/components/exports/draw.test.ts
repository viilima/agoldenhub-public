// The drawing, lightly: a stand-in pen records the text it is asked to write (jsdom has no canvas, so the pixels
// themselves aren't checked).
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import {
	drawPicture,
	drawSummary,
	measureWith,
	type Pen,
	pictureJpeg
} from '#lib/components/exports/draw.js';
import { pictureLayout, summaryLayout } from '#lib/components/exports/model.js';
import { pc } from '../../support/reports.js';

const metrics = (width: number): TextMetrics => ({
	width,
	actualBoundingBoxAscent: 0,
	actualBoundingBoxDescent: 0,
	actualBoundingBoxLeft: 0,
	actualBoundingBoxRight: 0,
	alphabeticBaseline: 0,
	emHeightAscent: 0,
	emHeightDescent: 0,
	fontBoundingBoxAscent: 0,
	fontBoundingBoxDescent: 0,
	hangingBaseline: 0,
	ideographicBaseline: 0
});

function stubPen() {
	const written: string[] = [];
	const gradient = { addColorStop: vi.fn() };
	const pen: Pen = {
		arcTo: vi.fn(),
		beginPath: vi.fn(),
		closePath: vi.fn(),
		createLinearGradient: () => gradient,
		createRadialGradient: () => gradient,
		fill: vi.fn(),
		fillRect: vi.fn(),
		fillStyle: '',
		fillText: (text: string) => {
			written.push(text);
		},
		font: '',
		lineCap: 'butt',
		lineJoin: 'miter',
		lineWidth: 1,
		measureText: (text: string) => metrics(text.length * 10),
		moveTo: vi.fn(),
		restore: vi.fn(),
		save: vi.fn(),
		scale: vi.fn(),
		shadowBlur: 0,
		shadowColor: '',
		stroke: vi.fn(),
		strokeStyle: '',
		textAlign: 'left',
		textBaseline: 'alphabetic',
		translate: vi.fn()
	};
	return { pen, written };
}

beforeEach(() => {
	vi.stubGlobal(
		'Path2D',
		class {
			constructor(readonly d: string) {}
		}
	);
});
afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

const words = { date: 'January 2, 2026', version: '1.2.0' };

test('the full picture writes the device, the level, the date, every card and the line at the bottom', () => {
	const { pen, written } = stubPen();
	drawPicture(pen, pictureLayout(pc, 1, measureWith(pen)), 1, words);
	expect(written.slice(0, 5)).toEqual([
		'DESK',
		'Windows PC · Windows 11 Pro 24H2',
		'aGoldenSpecs',
		'General report',
		'January 2, 2026'
	]);
	expect(written).toContain('PROCESSOR');
	expect(written).toContain('16 cores · 32 threads');
	expect(written.at(-1)).toBe(
		'Made with aGoldenSpecs 1.2.0 · links to every part are in the .txt report'
	);
});

test('the summary writes the device, a tile per section with its name and facts, the brand and the date', () => {
	const { pen, written } = stubPen();
	drawSummary(pen, summaryLayout(pc, measureWith(pen)), words);
	expect(written[0]).toBe('DESK');
	expect(written).toContain('GRAPHICS');
	expect(written).toContain('+1 more');
	expect(written).toContain('NVIDIA GeForce RTX 5090');
	expect(written.slice(-2)).toEqual(['aGoldenSpecs', 'January 2, 2026']);
});

test('measuring sets the font first', () => {
	const { pen } = stubPen();
	expect(measureWith(pen)('abc', '700 27px')).toBe(30);
	expect(pen.font).toMatch(/^700 27px system-ui/);
});

test("a browser that can't draw says so", () => {
	vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
	expect(() => pictureJpeg(pc, 1, words)).toThrow('canvas');
});
