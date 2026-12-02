// Pictures made from numbers, so matching is tested without a canvas: a seeded scene of soft blobs, drawn whole,
// cropped, mirrored, brightened or as unrelated noise.
import type { Pixels } from '#lib/match/fingerprint.js';

/** A seeded random number generator (mulberry32): the same seed always gives the same pictures. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Grey value (0 to 255) at a point of the world [0, 1] x [0, 1]. */
export type Scene = (x: number, y: number) => number;

/** A scene of soft light and dark blobs over a gentle slope. */
export function blobs(seed: number, count = 14): Scene {
	const rnd = seeded(seed);
	const list = Array.from({ length: count }, () => ({
		x: rnd(),
		y: rnd(),
		r: 0.05 + rnd() * 0.15,
		v: (rnd() - 0.5) * 220
	}));
	const tilt = rnd() * 60;
	return (x, y) => {
		let g = 110 + tilt * x;
		for (const b of list) g += b.v * Math.exp(-((x - b.x) ** 2 + (y - b.y) ** 2) / (b.r * b.r));
		return g;
	};
}

/** Part of the world to draw, in world units. */
export interface View {
	readonly x: number;
	readonly y: number;
	readonly w: number;
	readonly h: number;
}
export const WHOLE: View = { x: 0, y: 0, w: 1, h: 1 };

/** Draws a view of a scene as w x h RGBA pixels; `flip` mirrors it, `shift` brightens every pixel. */
export function draw(
	scene: Scene,
	w: number,
	h: number,
	view: View = WHOLE,
	{ flip = false, shift = 0, alpha = 255 } = {}
): Pixels {
	const data = new Uint8ClampedArray(w * h * 4);
	for (let py = 0; py < h; py++) {
		for (let px = 0; px < w; px++) {
			const fx = (px + 0.5) / w;
			const g =
				scene(view.x + (flip ? 1 - fx : fx) * view.w, view.y + ((py + 0.5) / h) * view.h) + shift;
			const i = (py * w + px) * 4;
			data[i] = g;
			data[i + 1] = g;
			data[i + 2] = g;
			data[i + 3] = alpha;
		}
	}
	return { width: w, height: h, data };
}

/** Grey pixels from a function of the pixel position. */
export function grid(w: number, h: number, f: (x: number, y: number) => number): Pixels {
	return draw((x, y) => f(Math.floor(x * w), Math.floor(y * h)), w, h);
}

/** Random grey noise. */
export function noise(seed: number, w: number, h: number): Pixels {
	const rnd = seeded(seed);
	return grid(w, h, () => rnd() * 255);
}

/** A w x h drawing of `scene` whose left `share` is painted over with `other`: a retouched copy. */
export function patched(scene: Scene, other: Scene, w: number, h: number, share: number): Pixels {
	const p = draw(scene, w, h);
	for (let y = 0; y < h; y++) {
		for (let x = 0; x < Math.round(w * share); x++) {
			const g = other(x / w, y / h);
			const i = (y * w + x) * 4;
			p.data[i] = g;
			p.data[i + 1] = g;
			p.data[i + 2] = g;
		}
	}
	return p;
}
