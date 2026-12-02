import { expect, test } from 'vitest';
import { dieShape } from '#lib/components/coin/die-shape.js';
import { SIDES } from '#lib/components/coin/presets.js';

test('every die has a body, facets and a place for its number inside the box', () => {
	for (const sides of SIDES) {
		if (sides === 2) continue;
		const shape = dieShape(sides);
		expect(shape.facets.length).toBeGreaterThan(0);
		expect(shape.textY).toBeGreaterThan(0);
		expect(shape.textY).toBeLessThan(100);
		expect(shape.fontSize).toBeGreaterThan(0);
	}
});

test('the d6 is a rounded square, the d20 a hexagon with nine edge lines and three shaded faces', () => {
	expect(dieShape(6).body).toEqual({ kind: 'rect', x: 11, y: 11, size: 78, rx: 13 });
	const d20 = dieShape(20);
	expect(d20.body.kind).toBe('polygon');
	expect(d20.facets).toHaveLength(10);
	expect(d20.shades).toHaveLength(3);
});

test('polygon corners are written with one decimal', () => {
	const body = dieShape(8).body;
	expect(body.kind === 'polygon' && body.points.split(' ')[0]).toBe('50.0,3.0');
});
