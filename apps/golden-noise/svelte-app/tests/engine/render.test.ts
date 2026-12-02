import { describe, expect, test } from 'vitest';
import { DEFAULTS, type SoundParams } from '#lib/components/sound/presets.js';
import { render, source, xorshift } from '#lib/engine/render.js';

const SR = 8000;
const peakOf = (a: Float32Array): number => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

describe('xorshift', () => {
	test('gives numbers in [0, 1), the same for the same seed', () => {
		const a = xorshift(5);
		const b = xorshift(5);
		for (let i = 0; i < 1000; i++) {
			const v = a();
			expect(v).toBeGreaterThanOrEqual(0);
			expect(v).toBeLessThan(1);
			expect(b()).toBe(v);
		}
	});
});

describe('source', () => {
	test('flat noise stays inside −1…1', () => {
		const next = source({ ...DEFAULTS, grain: 'flat' }, SR, xorshift(1));
		for (let i = 0; i < 1000; i++) expect(Math.abs(next())).toBeLessThanOrEqual(1);
	});

	test('velvet clicks about as often as its density says', () => {
		const next = source({ ...DEFAULTS, grain: 'velvet', density: 800 }, SR, xorshift(2));
		let clicks = 0;
		for (let i = 0; i < SR * 10; i++) if (next() !== 0) clicks++;
		expect(clicks / 10).toBeGreaterThan(700);
		expect(clicks / 10).toBeLessThan(900);
	});
});

describe('render', () => {
	const p: SoundParams = { ...DEFAULTS, space: 30, warmth: 20 };

	test('gives two ears of n samples, peaking at the level asked for', async () => {
		const [l, r] = await render(p, SR, SR, xorshift(3));
		expect(l).toHaveLength(SR);
		expect(r).toHaveLength(SR);
		expect(Math.max(peakOf(l), peakOf(r))).toBeCloseTo(p.level / 100, 5);
	});

	test('the loop has no click: the jump from the end back to the start is like any other step', async () => {
		const [l] = await render({ ...DEFAULTS, tilt: -6 }, SR * 2, SR, xorshift(4));
		let biggest = 0;
		for (let i = 1; i < l.length; i++)
			biggest = Math.max(biggest, Math.abs((l[i] ?? 0) - (l[i - 1] ?? 0)));
		const seam = Math.abs((l[0] ?? 0) - (l[l.length - 1] ?? 0));
		expect(seam).toBeLessThanOrEqual(biggest);
	});

	test('width 0 makes both ears the same', async () => {
		const [l, r] = await render({ ...DEFAULTS, width: 0 }, SR, SR, xorshift(5));
		expect(Array.from(r)).toEqual(Array.from(l));
	});

	test('the same seed gives the same sound', async () => {
		const [a] = await render(p, 500, SR, xorshift(9));
		const [b] = await render(p, 500, SR, xorshift(9));
		expect(Array.from(a)).toEqual(Array.from(b));
	});

	test('reports progress up to 0.8 and waits for each report', async () => {
		const seen: number[] = [];
		await render(p, SR, SR, xorshift(1), async (f) => {
			seen.push(f);
			await Promise.resolve();
		});
		expect(seen.at(-1)).toBe(0.8);
		expect(Math.max(...seen)).toBe(0.8);
	});
});
