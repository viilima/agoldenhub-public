// The drawing of each die in a 100 × 100 box, as the earlier app drew it: its outline, darker facets, the edge lines
// between faces, and where its number goes. Pure geometry; Die.svelte turns it into SVG.
import type { DieSize } from './presets.js';

export type Shape =
	| { readonly kind: 'path'; readonly d: string }
	| { readonly kind: 'polygon'; readonly points: string }
	| {
			readonly kind: 'rect';
			readonly x: number;
			readonly y: number;
			readonly size: number;
			readonly rx: number;
	  };

export interface DieShape {
	readonly body: Shape;
	/** faces in shadow */
	readonly shades: readonly Shape[];
	/** the face lines and edges, drawn faintly over the body */
	readonly facets: readonly Shape[];
	/** where the number sits, and its size */
	readonly textY: number;
	readonly fontSize: number;
}

type Point = readonly [number, number];

/** `count` corners of a regular polygon of radius `radius` around (50, 50), the first at `startDeg` */
function ngon(count: number, radius: number, startDeg: number): Point[] {
	return Array.from({ length: count }, (_, i) => {
		const angle = ((startDeg + (i * 360) / count) * Math.PI) / 180;
		return [50 + radius * Math.cos(angle), 50 + radius * Math.sin(angle)] as const;
	});
}

const pts = (points: readonly Point[]): string =>
	points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
const polygon = (points: readonly Point[]): Shape => ({ kind: 'polygon', points: pts(points) });
const line = ([ax, ay]: Point, [bx, by]: Point): Shape => ({
	kind: 'path',
	d: `M${ax.toFixed(1)} ${ay.toFixed(1)} L${bx.toFixed(1)} ${by.toFixed(1)}`
});

/** the corner of a list, which the drawings below index within bounds */
function at(points: readonly Point[], index: number): Point {
	return points[index] ?? [50, 50];
}

function d3(): DieShape {
	return {
		body: { kind: 'path', d: 'M50 9 A82 82 0 0 1 91 80 A82 82 0 0 1 9 80 A82 82 0 0 1 50 9 Z' },
		shades: [],
		facets: [
			{ kind: 'path', d: 'M50 19 A66 66 0 0 1 82.5 75 A66 66 0 0 1 17.5 75 A66 66 0 0 1 50 19 Z' }
		],
		textY: 56,
		fontSize: 36
	};
}

function d4(): DieShape {
	return {
		body: polygon([
			[50, 7],
			[95, 86],
			[5, 86]
		]),
		shades: [],
		facets: [{ kind: 'polygon', points: '50,17 86.5,81 13.5,81' }],
		textY: 60,
		fontSize: 32
	};
}

function d6(): DieShape {
	return {
		body: { kind: 'rect', x: 11, y: 11, size: 78, rx: 13 },
		shades: [],
		facets: [{ kind: 'rect', x: 18, y: 18, size: 64, rx: 8 }],
		textY: 50,
		fontSize: 40
	};
}

function d8(): DieShape {
	const o = ngon(6, 47, -90);
	return {
		body: polygon(o),
		shades: [polygon([at(o, 2), at(o, 3), at(o, 4)])],
		facets: [polygon([at(o, 0), at(o, 2), at(o, 4)])],
		textY: 46,
		fontSize: 30
	};
}

function d10(): DieShape {
	const o: Point[] = [
		[50, 4],
		[90, 34],
		[90, 62],
		[50, 96],
		[10, 62],
		[10, 34]
	];
	const k: Point[] = [
		[50, 4],
		[76, 52],
		[50, 70],
		[24, 52]
	];
	return {
		body: polygon(o),
		shades: [
			polygon([at(k, 1), at(o, 2), at(o, 3), at(k, 2)]),
			polygon([at(k, 3), at(o, 4), at(o, 3), at(k, 2)])
		],
		facets: [
			polygon(k),
			line(at(k, 1), at(o, 1)),
			line(at(k, 1), at(o, 2)),
			line(at(k, 3), at(o, 5)),
			line(at(k, 3), at(o, 4)),
			line(at(k, 2), at(o, 3))
		],
		textY: 42,
		fontSize: 27
	};
}

function d12(): DieShape {
	const o = ngon(10, 47, -90);
	const p = ngon(5, 29, -90);
	return {
		body: polygon(o),
		shades: [polygon([at(p, 2), at(o, 4), at(o, 5), at(o, 6), at(p, 3)])],
		facets: [polygon(p), ...p.map((corner, i) => line(corner, at(o, i * 2)))],
		textY: 50,
		fontSize: 28
	};
}

function d20(): DieShape {
	const o = ngon(6, 47, -90);
	const t = ngon(3, 31, -90);
	const edges: [number, number][] = [
		[0, 0],
		[1, 1],
		[1, 2],
		[1, 3],
		[2, 3],
		[2, 4],
		[2, 5],
		[0, 5],
		[0, 1]
	];
	return {
		body: polygon(o),
		shades: [
			polygon([at(t, 1), at(o, 2), at(o, 3)]),
			polygon([at(t, 2), at(o, 3), at(o, 4)]),
			polygon([at(t, 1), at(o, 3), at(t, 2)])
		],
		facets: [polygon(t), ...edges.map(([inner, outer]) => line(at(t, inner), at(o, outer)))],
		textY: 45,
		fontSize: 25
	};
}

const SHAPES: Record<DieSize, () => DieShape> = {
	3: d3,
	4: d4,
	6: d6,
	8: d8,
	10: d10,
	12: d12,
	20: d20
};

export const dieShape = (sides: DieSize): DieShape => SHAPES[sides]();
